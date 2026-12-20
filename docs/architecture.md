# Architecture

## Shape

Next.js (App Router) on new AWS Amplify. No backend/database in v1. Server route handlers call Bedrock (first-party integration, pinned Nova Micro, scoped IAM) and TypeSafe Jev (HTTPS, secret env var). Everything else is deterministic TypeScript in the app.

```mermaid
flowchart LR
  U[Visitor] --> UI[Workbench UI]
  UI --> API[Next.js route handlers]
  API --> NOVA[Bedrock Nova Micro<br/>chaos generation]
  API --> JEV[TypeSafe Jev<br/>before/after audit]
  API --> CORE[Core: rules + exporters]
  CORE --> EXP[FireLens fragments<br/>Fluent Bit / Fluentd]
  API -. fallback .-> BUNDLED[Bundled synthetic batches]
```

## Extensibility seams (interfaces)

- `LogSource`: preset | paste | nova-chaos → later: file upload, CloudWatch import.
- `Auditor`: jev → later: chunked Jev, other models, offline rules-only mode.
- `RuleEngine`: ordered guardrail rules → later: custom regex rules, saved profiles.
- `ConfigExporter`: fluent-bit | fluentd → later: Vector, OTel Collector, security routing.
- `RunStore` (stretch): none in v1 → Amplify backend (Postgres + Auth + Data API) for profiles/sanitised reports. Adding it later needs no re-platforming (verified: backend is optional/addable).

## Request flow

```mermaid
sequenceDiagram
  participant UI
  participant API
  participant Nova
  participant Jev
  UI->>API: scenario / pasted logs + toggles
  API->>Nova: generate batch (or bundled fallback)
  API->>Jev: audit raw logs (per-log)
  API->>API: apply deterministic rules
  API->>Jev: audit sanitised logs
  API-->>UI: logs, findings, before/after scores, export fragments
```

## Guardrails on the app itself

Batch ≤15 lines, paste size capped well under the 6 MB body limit, preset results cached, kill-switch env var disables model calls (presets + rules still work), 60s route timeout respected with bounded Jev concurrency. No raw logs persisted or logged server-side.
