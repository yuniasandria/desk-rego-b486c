// L021-not: negation, `not expr` (DESIGN.md "Leaves"). The literal holds exactly when the expression after
// `not` does not: when it is undefined, and when its value is `false`. That is OPA's negation as failure, so
// `not true = false` holds, `not data.q` holds while `q` is undefined or false, and a call is negated by what
// it answers, not by being a call. The inner expression runs under the environment the literal stands in, so
// a variable bound around it is read as bound; nothing it binds escapes, and the literal yields the outer
// environment unchanged, once, or not at all. An error the inner expression raises is the literal's error
// too, save a builtin's own failure, which the evaluation core has already turned into undefined (or, under
// strict builtin errors, into the error that stops the query) before this leaf sees it.
//
// The parser core hands this leaf the parser just past the `not` token. What follows is one expression
// literal: a term, a `k, v in xs` membership, or a term joined to a second by `=` or `:=`, which is the
// `eq` or `assign` call the parser core builds for an unnegated literal. `with` modifiers after it are the
// parser core's to read, and they apply to the negated literal as a whole.

import { evalLiteral, intercept } from '../core/eval.js';
import { defineNode, defineSyntax } from '../core/registry.js';
import { ASSIGN, UNIFY } from '../core/syntax.js';

// A call of the builtin `name` on `args`, spelled `infix` in the source, as the parser core writes one.
function builtinCall(name, args, infix, text) {
  const fn = { kind: 'Ref', text: name, head: { kind: 'Var', name, text: name }, path: [] };
  return { kind: 'Call', text, fn, args, target: null, infix };
}

// The term after `not`, with a following `, v in xs` read as the three-argument membership when it is one.
// A comma that starts no membership is left where it stands, for the body parser to refuse.
function negatedTerm(p, start) {
  const first = p.parseTerm(0);
  if (!p.at(',')) return first;
  const mark = p.mark();
  p.next();
  const second = p.parseTerm(0);
  if (!p.accept('in')) {
    p.reset(mark);
    return first;
  }
  const domain = p.parseTerm(0);
  return builtinCall('internal.member_3', [first, second, domain], 'in', p.text(start));
}

// `not expr`: `start` is the `not` token, already consumed. The answer is the expression literal the parser
// core would have built, marked negated.
function parseNot(p, start) {
  let term = negatedTerm(p, start);
  if (p.at('=') || p.at(':=')) {
    const op = p.next();
    const right = p.parseTerm(0);
    term = builtinCall(op.value === ':=' ? ASSIGN : UNIFY, [term, right], op.value, p.text(start));
  }
  return { kind: 'Expr', text: p.text(start), term, negated: true, with: [] };
}

// The envs under which the negated `literal` holds: the outer env, once, when the literal without its
// negation yields nothing under that env. The inner search stops at its first answer; only whether it has
// one matters, never which bindings it found.
function* evalNot(literal, env) {
  const inner = { ...literal, negated: false };
  const search = evalLiteral(inner, env)[Symbol.iterator]();
  let first;
  try {
    first = search.next();
  } finally {
    if (typeof search.return === 'function') search.return();
  }
  if (first.done) yield env;
}

defineSyntax('literal', 'not', parseNot);
defineNode('Not', evalNot);
intercept('literal', 'Not', (literal, env) => evalNot(literal, env));
