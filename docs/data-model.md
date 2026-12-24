# Data model (v1: in-memory only, nothing stored)

```ts
type LogLine = {
  id: string;
  raw: Record<string, unknown>;   // parsed JSON log object
  source: "preset" | "paste" | "nova";
};

type Finding = {
  logId: string;
  ruleId: string;                 // e.g. "secret.bearer-jwt"
  field: string;                  // dotted path
  action: "redact" | "mask" | "remove-key" | "drop-line";
  before: string;                 // truncated, never full secret in UI logs
  after: string;
};

type AuditVerdict = {             // one per log line, before and after
  logId: string;
  hasPii: number;                 // Jev noul probability 0-1
  hasSecret: number;
  attackType: "none" | "sqli_probe" | "auth_bruteforce" | "ssrf_attempt" | "malformed_payload";
  attackProbabilities: Record<string, number>;
  riskScore: number;              // Jev score 0-3, may be fractional
  riskProbabilities: number[];
  confidence: number;
};

type GuardrailProfile = {         // v1: toggles in UI state; stretch: saved per user
  redactSecrets: boolean;
  maskEmails: boolean;
  dropHealthchecks: boolean;
  removeSensitiveKeys: string[];  // e.g. ["authorization", "password"]
  // stretch: hashEmails, isolateSecurityAlerts (needs destination + routing design)
};

type AuditRun = {                 // response object; not persisted in v1
  id: string;
  createdAt: string;
  lines: LogLine[];
  sanitised: Record<string, unknown>[];
  findings: Finding[];
  before: AuditVerdict[];
  after: AuditVerdict[];
  exports: { fluentBit: string; fluentBitLua: string; fluentd: string; fluentdPlugin: string; taskDefSnippet: string; dockerfile: string };
  meta: { jevModel: string; novaModel?: string; fallbackUsed: boolean; costEstimateUsd: number };
};
```

Stretch tables (Amplify backend, Postgres): `profiles(id, owner, name, rules_json)`, `reports(id, owner, created_at, summary_json, is_public)` - summary contains scores/findings counts and sanitised lines only, never raw logs.
