# FireLens Guard

A small workbench for checking what your AWS logs are leaking.

You pick a preset, generate a batch of dirty logs with Nova Micro, or
paste your own JSON logs. TypeSafe Jev scores each line for secrets,
personal data and attack traffic. You flip guardrail toggles, the
rules clean the logs, Jev scores them again, and you export a
FireLens config fragment that applies the same rules in production.

Built for the AWS Amplify Your Ideas competition
(`#workplace-efficiency`), on the new AWS Amplify.

## Status

Core loop is built and tested: rule engine, presets and the Fluent
Bit / Fluentd exporters live in `lib/`, run `npm test`. Next up is
the Next.js scaffold, then wiring in Nova and Jev. Plan is in
`docs/plan.md`, setup steps in `docs/setup.md`.

## How it works

1. Pick a preset (leaked JWT, SQL injection probe, UK GDPR dump),
   generate a batch with Nova Micro, or paste your own logs.
2. Jev scores every line: personal data, secret, attack type, risk.
3. Toggle the guardrails: redact secrets, mask emails, drop
   healthchecks, remove sensitive keys, mask UK personal data.
4. Plain deterministic rules do the cleaning. Jev re-scores the
   result so you can see before and after.
5. Export a FireLens extra-config fragment (Fluent Bit first,
   Fluentd second), plus the task definition and Dockerfile bits.

One thing to be clear about: the rules do the redacting, Jev only
scores. Scores come with confidence values. This does not prove
nothing leaked, and the UI will not claim it does.

## Notes

- No signup needed to try it. Raw logs are never stored.
- The rule engine, auditor and exporters sit behind interfaces, so
  saved profiles or more exporters can be added later without a
  rewrite.
- Facts in the planning docs were checked against official docs.
  Anything unchecked is marked UNVERIFIED.
- Writing style for docs: `.agents/writing.md`.
