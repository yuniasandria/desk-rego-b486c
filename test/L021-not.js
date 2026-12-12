// L021-not: negation, `not expr`. Expected outcomes are OPA v1.23.0's: the literal holds exactly when the
// expression after `not` is undefined or false, a call included, and nothing it binds escapes.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rego } from '../src/index.js';

const input = '{"a":[1,2],"o":{"x":1},"f":false,"t":true}';
const run = (query, extra = {}) => rego({ query, input, ...extra });
const rows = (query, extra = {}) => JSON.parse(run(query, extra));

test('constants and unification', () => {
  assert.equal(rows('not true = false').length, 1);
  assert.deepEqual(rows('x := 1; not true = true'), []);
  assert.equal(rows('not false').length, 1);
  assert.deepEqual(rows('x := 1; not true'), []);
  assert.equal(rows('not 1 == 2').length, 1);
  assert.deepEqual(rows('x := 1; not 1 == 1'), []);
});

test('undefined and false hold, a defined true value does not', () => {
  assert.equal(rows('not input.zzz').length, 1);
  assert.equal(rows('not input.f').length, 1);
  assert.deepEqual(rows('x := 1; not input.t'), []);
  assert.deepEqual(rows('x := 1; not input.a'), []);
  assert.equal(rows('not input.o.zzz').length, 1);
  assert.deepEqual(rows('x := 1; not input.o.x'), []);
});

test('a variable bound around the negation is read as bound', () => {
  assert.equal(rows('y := 2; not y == 1').length, 1);
  assert.deepEqual(rows('y := 2; not y == 2'), []);
  assert.equal(rows('y := "zz"; not input.o[y]').length, 1);
  assert.deepEqual(rows('y := "x"; not input.o[y]'), []);
});

test('nothing the negated expression binds escapes', () => {
  const out = rows('not input.a[_] == 99; x := 1');
  assert.equal(out.length, 1);
  assert.deepEqual(out[0].bindings, { x: 1 });
  assert.deepEqual(rows('x := 1; not input.a[_] == 2'), []);
});

test('in a rule body, over rules and functions', () => {
  const modules = [
    'package t\np if { not data.t.q }\nq if { false }\nr if { not data.t.s }\ns := true\n'
      + 'f(x) := x == 1\ng if { not data.t.f(2) }\nh if { not data.t.f(1) }\n',
  ];
  assert.equal(rows('data.t.p', { modules }).length, 1);
  assert.deepEqual(rows('x := 1; data.t.r', { modules }), []);
  assert.equal(rows('data.t.g', { modules }).length, 1);
  assert.deepEqual(rows('x := 1; data.t.h', { modules }), []);
});

test('a set rule read through a negated ref', () => {
  const modules = ['package t\np if { not data.t.q.v0 }\nq contains x if { x := input.o.x }\n'];
  assert.equal(rows('data.t.p', { modules }).length, 1);
  const hit = ['package t\np if { not data.t.q[1] }\nq contains x if { x := input.o.x }\n'];
  assert.deepEqual(rows('x := 1; data.t.p', { modules: hit }), []);
});

test('assigning inside a negation is a compile error, a dangling not a parse error', () => {
  const modules = ['package t\np if { not x := 1 }\n'];
  assert.throws(() => run('data.t.p', { modules }), (err) => err.code === 'rego_compile_error');
  assert.throws(() => run('not'), (err) => err.code === 'rego_parse_error');
});
