# AGENTS.md — FireLens Guard

Read this first, then `.agents/context/` and `docs/`.

Roles: `.agents/README.md` — researcher and reviewer are read-only,
builder is the only writer. No in-product agent framework (see decisions).

Commands: `npm test` (Node 24+, no dependencies yet). Core logic lives
in `lib/` (types, rules, presets, exporters), framework-free until the
Next.js scaffold lands.

## What this is

AWS Amplify Your Ideas entry (deadline 15 Jan 2027, 11:59pm PT). Public workbench: Nova Micro generates dirty AWS logs → Jev audits → guardrail toggles → deterministic redaction → Jev re-audits → export FireLens config. Category `#workplace-efficiency`.

## Hard rules

- **New Amplify only** (`aws amplifygen3`, `amplify.jsonc`, Node 24+, Next.js 15.5.15+/16.2+). Never Gen 2 (`ampx`, `npm create amplify`, Cognito/AppSync/DynamoDB resource files).
- **Verify, don't assume.** Check official docs before using any API, limit, price or config syntax. Record source + date in `.agents/context/verified-facts.md`. Flag unverified items explicitly.
- **No raw logs stored.** Not in a database, not in analytics, not in share links. Sanitised summaries only, and only in stretch scope.
- **Deterministic rules redact; Jev scores.** Never claim verified zero leakage. Surface probabilities/confidence.
- **Secrets server-side only.** Jev key via `aws amplifygen3 var set --secret`; never `NEXT_PUBLIC_`, never in repo, never register Jev as a custom integration (forces full IAM mode — verified). Bedrock via first-party integration, pinned model, scoped mode.
- **Abuse caps are features:** batch size cap, paste size cap, preset caching, kill-switch env var, bundled fallback batches. Basic plan has no WAF rate limiting (verified).
- **Proof of skill from day one:** capture skill install output, deploy logs, committed `amplify.jsonc`. Format judges accept is unverified — capture everything.
- **Extensibility seams stay:** `LogSource`, `Auditor`, `RuleEngine`, `ConfigExporter` interfaces (see `docs/architecture.md`). New features plug in; no rewrites of the core loop.
- Plain-English UI copy. Presets must teach the tool in one screen; judges may not know FireLens.

## Scope

V1: public workbench, presets + paste + Nova generation with fallbacks, toggles, before/after scorecard, Fluent Bit + Fluentd export fragments, deployed live.
Stretch (only if ahead): auth + saved profiles (Amplify backend), shareable sanitised reports, security-routing export, email hashing.
Out: storing raw logs, claiming compliance certification, multi-tenancy.

## Workflow

- Plan in `docs/` before code. Update decisions in `.agents/context/decisions.md` when scope changes.
- Validate exported configs in CI (dry-run with wrapper config; see verified facts).
- Keep builds lean: build minutes share the Basic compute allowance with SSR.
