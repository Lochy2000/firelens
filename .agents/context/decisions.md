# Decisions

- 20 Dec 2026: Slim FireLens Guard locked. Public workbench, no auth/profiles/reports/raw-log storage in v1; extensible interfaces so they can be added later.
- 20 Dec 2026: New Amplify (amplifygen3), not Gen 2. Original spec's Gen 2 backend section superseded.
- 20 Dec 2026: Fluent Bit export primary (AWS-recommended FireLens router, provided image), Fluentd secondary. Filters-only fragments; security routing is stretch (needs destination + tag rewriting).
- 20 Dec 2026: Deterministic rules redact, Jev audits. No "verified zero leakage" claims.
- 20 Dec 2026: Jev per-log audit default for attribution; compare chunked batching empirically before optimising.
- 20 Dec 2026: Nova chaos with schema validation + bundled fallback batches; demo must survive model/quota failure.
- Open: region (eu-west-1 vs eu-west-2 - test Nova call), AWS account/profile status, TypeSafe key + ZDR, email hashing feasibility in routers.
- 20 Dec 2026: Agents - dev-side roles yes (researcher/reviewer read-only, builder sole writer; parallel research and clean-context review are where multi-agent pays, parallel writing is where it breaks), in-product agent framework no (Nova generates, Jev audits, rules clean; extra model calls add cost/latency to a sequential loop). Revisit only if a feature needs planning/tool use.
- 20 Dec 2026: Core loop first, no AI dependency: `lib/` rule engine + presets + Fluent Bit/Fluentd exporters with tests, before Next.js scaffold. Fluent Bit string redaction via exported guard.lua (modify filter cannot regex-replace - verified).
- 24 Dec 2026: Exports parse the `log` field as JSON first, because FireLens delivers JSON lines as an escaped string (aws-samples parse-json example). The Fluent Bit fragment therefore has a [SERVICE] Parsers_File line as well as filters. Fluentd now ships a small filter plugin (guard.rb): record_transformer only rewrites named fields, so it could not clean parsed or nested ones. Still no match/output in either. Not yet run in real routers.
