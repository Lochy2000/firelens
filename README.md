# FireLens Guard

An AWS log security workbench: generate realistic dirty AWS logs (leaked secrets, PII, attack probes), audit them with TypeSafe Jev, apply visual guardrails, re-audit the cleaned logs, and export a FireLens configuration that enforces the same rules in production.

Built for the AWS Amplify Your Ideas competition (`#workplace-efficiency`), on the new AWS Amplify.

## Status

Core loop built and tested (`lib/`: rule engine, presets, FireLens exporters; `npm test`). Next.js/Amplify scaffold, Nova generation and Jev audit are next — see `docs/plan.md`. Architecture, data model and diagrams are in `docs/`; agent context and roles are in `AGENTS.md` and `.agents/`.

## How it will work

1. Pick a preset scenario (leaked JWT, SQLi probe, UK-GDPR dump), generate a chaos batch with Amazon Nova Micro, or paste your own JSON logs.
2. Jev scores every line: PII? secret? attack type? risk 0–3.
3. Toggle guardrails (redact secrets, mask emails, drop healthchecks, remove sensitive keys).
4. Deterministic rules clean the logs; Jev re-scores them. Before/after, side by side.
5. Export a FireLens extra-config fragment (Fluent Bit primary, Fluentd secondary), a task-definition snippet and Dockerfile lines.

Deterministic rules do the redacting. Jev is the auditor, not the guarantee — scores are shown with confidence, never as "verified zero leakage".

## Principles

- No signup to try it. No raw logs stored, ever.
- Extensible by design: rule engine, auditor and config exporters sit behind interfaces so saved profiles, shareable reports and more exporters can be added without a rewrite.
- Verified facts only in planning docs; anything unverified is flagged.
