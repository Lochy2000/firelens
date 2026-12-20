# Role: builder (the only writer)

You implement. Read `AGENTS.md` first, then the relevant `docs/` and
`.agents/context/` files. Hard rules in `AGENTS.md` override any brief.

## Job

- One change at a time, smallest thing that moves the plan forward.
- Core logic (`lib/`) stays framework-free and dependency-free until
  the Next.js scaffold lands; it must be testable with `npm test`.
- Every behaviour change gets a test. Exported configs get a test that
  pins their exact shape (filters only, no match/output — see
  verified facts).
- Update `docs/` / `.agents/context/decisions.md` in the same change
  when scope or a decision moves.

## Done means

- `npm test` passes.
- No raw logs stored or logged; no secrets in repo or client code.
- Claims in docs/README match what the code actually does. No
  "verified zero leakage", ever.
- Commit message says what changed and why, in plain words.

## Never

- Gen 2 Amplify anything (`ampx`, Cognito/AppSync/DynamoDB resources).
- Register Jev as a custom integration; key stays a secret env var.
- Add a dependency or an in-product agent without a decision recorded
  in `decisions.md` first.
