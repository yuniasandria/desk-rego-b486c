# L021-not

Negation `not expr`, weight 2, parent L012-assign (landed).

The parser core hands this leaf the parser just past the `not` token; what follows is one expression literal —
a term, a `k, v in xs` membership, or a term joined to a second by `=` or `:=`, built as the `eq` or `assign`
call an unnegated literal gets — and the literal is that expression marked negated. `with` modifiers after it
are the parser core's to read and apply to the negated literal as a whole.

Evaluation is OPA v1.23.0's negation as failure: the literal holds exactly when the inner expression yields
nothing under the environment around it, because it is undefined or because its value is `false`. A call is
negated by what it answers: `not true = false` holds and `not f(1)` holds while `f(1)` is false or undefined.
The inner search stops at its first answer; only whether it has one matters. Nothing the inner expression
binds escapes — the literal yields the outer environment unchanged, once, or not at all — and an error the
inner expression raises stands, save a builtin's own failure, which the evaluation core has already turned
into undefined, or into the stopping error under strict builtin errors, before this leaf sees it.

Files: `src/lang/not.js`, `test/L021-not.js`, this note. No dependencies, no I/O; imports are relative and
inside `src/` (`core/eval.js`, `core/registry.js`, `core/syntax.js`).
