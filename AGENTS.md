# AGENTS.md - FireLens Guard

Read this first, then `.agents/context/` and `docs/`.
Writing style: `.agents/writing.md`. Follow it in every doc and
commit message.

Roles are in `.agents/README.md`. Researcher and reviewer are
read-only, builder is the only writer. No agent framework inside
the app itself (see decisions).

Commands: `npm test` (Node 24+, no dependencies yet). Core logic is
in `lib/` (types, rules, presets, exporters) and stays
framework-free until the Next.js scaffold lands.

## What this is

Entry for AWS Amplify Your Ideas, deadline 15 Jan 2027, 11:59pm PT,
category `#workplace-efficiency`. Public workbench: Nova Micro
generates dirty AWS logs, Jev audits them, guardrail toggles clean
them with deterministic rules, Jev re-audits, user exports a
FireLens config.

## Hard rules

- New Amplify only (`aws amplifygen3`, `amplify.jsonc`, Node 24+,
  Next.js 15.5.15+ or 16.2+). No Gen 2: no `ampx`, no
  `npm create amplify`, no Cognito/AppSync/DynamoDB resource files.
- Verify before assuming. Check official docs for any API, limit,
  price or config syntax. Record source and date in
  `.agents/context/verified-facts.md`. Mark unchecked items
  UNVERIFIED.
- No raw logs stored. Not in a database, not in analytics, not in
  share links. Sanitised summaries only, and only in stretch scope.
- Rules redact, Jev scores. Never claim verified zero leakage. Show
  probabilities and confidence as they are.
- Secrets stay server-side. Jev key goes in with
  `aws amplifygen3 var set --secret`. Never `NEXT_PUBLIC_`, never in
  the repo, never registered as a custom integration (that forces
  full IAM mode, checked). Bedrock uses the first-party integration,
  pinned model, scoped mode.
- Abuse caps are part of the design: batch cap, paste cap, preset
  caching, kill-switch env var, bundled fallback batches. The Basic
  plan has no WAF rate limiting (checked), so the caps are the
  protection.
- Capture proof of skill from day one: skill install output, deploy
  logs, committed `amplify.jsonc`. What format judges accept is
  UNVERIFIED, so keep everything.
- Keep the interfaces: `LogSource`, `Auditor`, `RuleEngine`,
  `ConfigExporter` (see `docs/architecture.md`). New features plug
  in. No rewriting the core loop to add one.
- UI copy in plain English. A preset should teach the tool on one
  screen. Assume judges have never used FireLens.

## Scope

V1: public workbench, presets, paste, Nova generation with
fallbacks, toggles, before/after scorecard, Fluent Bit and Fluentd
export fragments, deployed live.

Stretch, only if ahead of schedule: auth and saved profiles
(Amplify backend), shareable sanitised reports, security-routing
export, email hashing.

Out: storing raw logs, compliance claims, multi-tenancy.

## Workflow

- Plan in `docs/` before writing code. Record scope changes in
  `.agents/context/decisions.md`.
- Validate exported configs in CI with dry-run wrapper configs
  (fragment on its own will not validate).
- Keep builds lean. Build minutes and SSR share the Basic compute
  allowance.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
