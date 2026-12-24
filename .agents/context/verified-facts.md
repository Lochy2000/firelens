# Verified facts (checked 20 Dec 2026, official docs)

## New Amplify
- Next.js 15.5.15+ supported, 16.2+ recommended; App Router; route handlers are the documented pattern for third-party API keys / AI models. Node 24+, latest AWS CLI v2 (`aws amplifygen3`). https://docs.aws.amazon.com/amplify/latest/userguide/ssr-supported-features.html - /backend-server-logic.html - /deploy-with-ai-agents.html
- Limits: 60s SSR timeout, 2,048 MB, 6 MB request body; env vars 4 KB/environment total; secrets via `var set --secret`, KMS-encrypted, effective next deploy. /quotas-chapter.html - /environment-secrets.html
- Backend optional/addable later: Postgres 17 + Better Auth + PostgREST Data API, no GraphQL/realtime; sleeps idle, Basic pauses after 7 days inactive (manual resume). /backend-how-it-works.html - /deploy-backend.html
- Integrations: S3, Aurora DSQL, Bedrock only. Bedrock integration pins model, grants InvokeModel; does not request model access. Custom integrations force full IAM mode - keep Jev as plain secret. /integrations-amazon-bedrock.html - /integrations-custom.html - /add-IAM-roles.html
- Basic $0: 5 vCPU-h + 400 GB-h compute shared builds+SSR, 1M CDN req, 100 GB transfer; no WAF rate limiting; overage off > app pauses, no surprise bill. Connected resources (Bedrock) bill separately. /pricing.html
- Backend regions incl. eu-west-1, eu-west-2, eu-north-1. /quotas-chapter.html
- UNVERIFIED: in-memory rate limiter persistence; proof-of-skill accepted format; frontend-only regions beyond the nine.

## Jev (TypeSafe)
- Pin `jev-1.16.0` (aliases: latest>1.14.0, preview>1.16.0). $0.042/1M input, output free; 1.16 promo $0.021 to 31 Dec 2026. 64k ctx/request. https://docs.typesafe.ai/models
- `POST /v1/systemone`, Bearer key, `{model,state,questions}`; SDK `@typesafe-ai/sdk` Node 22+, `noul/score/choice` builders, probabilities + confidence in answers. https://docs.typesafe.ai/api/system-one - /sdk/javascript.md
- Default rate limits 100k tokens/sec + 80 req/sec per org; prepaid credits via Settings -> Billing, no free/trial credits (help.typesafe.ai, checked 21 Dec 2026). Minimum top-up UNVERIFIED. No training on inputs; ZDR free by support request - apply early. https://help.typesafe.ai/articles/5974925716
- Live check 23 Dec 2026: `POST /v1/systemone` with `jev-1.16.0` returned `{"model":"jev-1.16.0","answers":{"has_pii":{"type":"noul","noul":0.93}},"usage":{"input_tokens":282,"output_tokens":22}}`.

## Nova Micro (Bedrock)
- `amazon.nova-micro-v1:0`; EU geo `eu.amazon.nova-micro-v1:0`; in-region eu-west-2. 128k ctx, text-only. $0.035/$0.14 per 1M (exact EU geo figure UNVERIFIED, ~$0.04/$0.16 secondary).
- No structured output on Micro; tool calling supported (validate anyway). Converse API via `@aws-sdk/client-bedrock-runtime`. Model access: first invocation enables, no request for Amazon models. https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-nova-micro.html - /model-access.html
- Live check 23 Dec 2026: `eu-north-1` bare `amazon.nova-micro-v1:0` requires an inference profile; `eu.amazon.nova-micro-v1:0` returned `Operation not allowed`; `eu-west-2` returned `AccessDeniedException` ("Your account is currently being verified"). Re-test once verification clears.

## FireLens / Fluent
- Router type fluentd|fluentbit; custom config via config-file-type file|s3 (Fargate: file only), path must not be the reserved generated path. Generated order: sources > metadata > your fragment > sinks. Export filters only, no match/output in v1. Tags `<container>-firelens-<taskID>`; guard filters match `*`/`**`.
- AWS recommends Fluent Bit, image `public.ecr.aws/aws-observability/aws-for-fluent-bit:3`; Fluentd = own image.
- Fluent Bit modify can't regex-replace values; lua filter can walk all strings (export guard.lua file; inline code UNVERIFIED). Fluentd record_transformer+enable_ruby gsub on named fields (e.g. `log`), remove_keys, grep exclude.
- CI: `fluentd --dry-run` / `fluent-bit --dry-run` on wrapper configs (fragment alone won't validate); dry-run may not catch regex/Lua semantics - unit-test redactor.
