// Shared shapes. Mirrors docs/data-model.md - keep the two in sync.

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
  before: string; // hidden placeholder - never the matched value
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

export type AttackType =
  | "none"
  | "sqli_probe"
  | "auth_bruteforce"
  | "ssrf_attempt"
  | "malformed_payload";

export interface AuditVerdict {
  logId: string;
  hasPii: number; // Jev noul probability 0-1
  hasSecret: number; // Jev noul probability 0-1
  attackType: AttackType;
  attackProbabilities: Record<string, number>;
  riskScore: number; // Jev score 0-3, may be fractional
  riskProbabilities: number[];
  confidence: number;
}

export interface AuditUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface AuditBatchResult {
  verdicts: AuditVerdict[];
  usage: AuditUsage;
  model: string;
}

export interface Auditor {
  audit(lines: LogLine[]): Promise<AuditBatchResult>;
}

export interface AuditMeta {
  jevModel: string;
  jevUsed: boolean;
  jevUnavailableReason?: string;
  novaModel?: string;
  fallbackUsed: boolean;
  inputTokens: number;
  outputTokens: number;
  costEstimateUsd: number;
}

export const LIMITS = {
  maxBatchLines: 15,
  maxPasteBytes: 32 * 1024,
} as const;
