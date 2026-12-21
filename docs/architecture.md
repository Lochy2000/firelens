# Architecture

## Shape

Next.js (App Router) on the new AWS Amplify. No database or backend
in v1. Route handlers on the server call Bedrock (first-party
integration, pinned Nova Micro, scoped IAM) and TypeSafe Jev (HTTPS,
key in a secret env var). The rest is plain TypeScript in the app.

```mermaid
flowchart LR
  U[Visitor] --> UI[Workbench UI]
  UI --> API[Next.js route handlers]
  API --> NOVA[Bedrock Nova Micro, chaos generation]
  API --> JEV[TypeSafe Jev, before/after audit]
  API --> CORE[Core: rules and exporters]
  CORE --> EXP[FireLens fragments, Fluent Bit / Fluentd]
  API -. fallback .-> BUNDLED[Bundled synthetic batches]
```

## Interfaces

These exist so features can be added without a rewrite.

- `LogSource`: preset, paste, Nova. Later maybe file upload or
  CloudWatch import.
- `Auditor`: Jev. Later maybe chunked calls or a rules-only offline
  mode.
- `RuleEngine`: ordered guardrail rules. Later maybe custom regex
  rules and saved profiles.
- `ConfigExporter`: Fluent Bit, Fluentd. Later maybe Vector or
  security routing.
- `RunStore` (stretch only): nothing in v1. Later the Amplify
  backend (Postgres, Auth, Data API) for profiles and sanitised
  reports. The backend can be added later without re-platforming
  (checked).

## Request flow

```mermaid
sequenceDiagram
  participant UI
  participant API
  participant Nova
  participant Jev
  UI->>API: scenario or pasted logs, plus toggles
  API->>Nova: generate batch (or use bundled fallback)
  API->>Jev: audit raw logs, one call per line
  API->>API: apply deterministic rules
  API->>Jev: audit cleaned logs
  API-->>UI: logs, findings, before/after scores, export fragments
```

## Limits on the app itself

Batch capped at 15 lines. Paste size capped well under the 6 MB
request body limit. Preset results cached. A kill-switch env var
turns model calls off, presets and rules keep working. Route
handlers have a 60 second timeout, so Jev calls run with bounded
concurrency. Raw logs are not stored or written to server logs.
