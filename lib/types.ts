// Shared shapes. Mirrors docs/data-model.md — keep the two in sync.

export type LogSourceKind = "preset" | "paste" | "nova";

export interface LogLine {
  id: string;
  raw: Record<string, unknown>;
  source: LogSourceKind;
}

export type FindingAction = "redact" | "mask" | "remove-key" | "drop-line";

export interface Finding {
  logId: string;
  ruleId: string;
  field: string; // dotted path, "" for whole-line actions
  action: FindingAction;
  before: string; // hidden placeholder — never the matched value
  after: string;
}

export interface GuardrailProfile {
  redactSecrets: boolean;
  maskEmails: boolean;
  maskUkPii: boolean; // NI numbers, postcodes, payment cards (Luhn-checked)
  dropHealthchecks: boolean;
  removeSensitiveKeys: string[];
}

export const DEFAULT_PROFILE: GuardrailProfile = {
  redactSecrets: true,
  maskEmails: true,
  maskUkPii: true,
  dropHealthchecks: true,
  removeSensitiveKeys: [
    "authorization", "password", "passwd", "api_key", "x-api-key",
    "secret", "client_secret", "token", "access_token", "refresh_token",
    "cookie", "set-cookie", "private_key",
  ],
};

export interface CleanResult {
  lines: LogLine[]; // kept lines, sanitised
  dropped: LogLine[]; // lines removed entirely (e.g. healthchecks)
  findings: Finding[];
}
