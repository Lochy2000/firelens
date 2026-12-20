// Deterministic guardrail rules. These do the redacting; Jev only
// scores before/after (see AGENTS.md). No model calls, no storage,
// no dependencies — this must run identically in tests, in route
// handlers, and (mirrored) in the exported FireLens fragments.

import type { CleanResult, Finding, GuardrailProfile, LogLine } from "./types.ts";

const JWT = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const BEARER = /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi;
const AWS_ACCESS_KEY = /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g;
const EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

const HEALTHCHECK_PATHS = new Set(["/health", "/healthz", "/ready", "/live", "/ping"]);

function truncate(value: string): string {
  return value.length <= 24 ? value : `${value.slice(0, 12)}…${value.slice(-4)}`;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  const head = local.slice(0, 1);
  return `${head}***@${domain}`;
}

interface Ctx {
  logId: string;
  profile: GuardrailProfile;
  findings: Finding[];
}

function cleanString(value: string, field: string, ctx: Ctx): string {
  let out = value;
  if (ctx.profile.redactSecrets) {
    const patterns: Array<[RegExp, string, string]> = [
      [JWT, "secret.jwt", "[REDACTED_JWT]"],
      [BEARER, "secret.bearer", "Bearer [REDACTED]"],
      [AWS_ACCESS_KEY, "secret.aws-access-key", "[REDACTED_AWS_KEY]"],
    ];
    for (const [pattern, ruleId, replacement] of patterns) {
      out = out.replace(pattern, (match) => {
        ctx.findings.push({
          logId: ctx.logId, ruleId, field, action: "redact",
          before: truncate(match), after: replacement,
        });
        return replacement;
      });
    }
  }
  if (ctx.profile.maskEmails) {
    out = out.replace(EMAIL, (match) => {
      const masked = maskEmail(match);
      ctx.findings.push({
        logId: ctx.logId, ruleId: "pii.email", field, action: "mask",
        before: truncate(match), after: masked,
      });
      return masked;
    });
  }
  return out;
}

function cleanValue(value: unknown, field: string, ctx: Ctx): unknown {
  if (typeof value === "string") return cleanString(value, field, ctx);
  if (Array.isArray(value)) {
    return value.map((item, i) => cleanValue(item, `${field}[${i}]`, ctx));
  }
  if (value !== null && typeof value === "object") {
    return cleanObject(value as Record<string, unknown>, field, ctx);
  }
  return value;
}

function cleanObject(
  obj: Record<string, unknown>,
  prefix: string,
  ctx: Ctx,
): Record<string, unknown> {
  const remove = new Set(ctx.profile.removeSensitiveKeys.map((k) => k.toLowerCase()));
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    const field = prefix ? `${prefix}.${key}` : key;
    if (remove.has(key.toLowerCase())) {
      ctx.findings.push({
        logId: ctx.logId, ruleId: "key.sensitive", field, action: "remove-key",
        before: truncate(String(value)), after: "(removed)",
      });
      continue;
    }
    out[key] = cleanValue(value, field, ctx);
  }
  return out;
}

function isHealthcheck(raw: Record<string, unknown>): boolean {
  const path = raw["path"] ?? raw["url"] ?? raw["request_path"];
  if (typeof path === "string" && HEALTHCHECK_PATHS.has(path.split("?")[0])) return true;
  const ua = raw["user_agent"] ?? raw["userAgent"];
  return typeof ua === "string" && ua.includes("ELB-HealthChecker");
}

export function cleanLogs(lines: LogLine[], profile: GuardrailProfile): CleanResult {
  const kept: LogLine[] = [];
  const dropped: LogLine[] = [];
  const findings: Finding[] = [];

  for (const line of lines) {
    if (profile.dropHealthchecks && isHealthcheck(line.raw)) {
      findings.push({
        logId: line.id, ruleId: "noise.healthcheck", field: "",
        action: "drop-line", before: truncate(JSON.stringify(line.raw)), after: "(dropped)",
      });
      dropped.push(line);
      continue;
    }
    const ctx: Ctx = { logId: line.id, profile, findings };
    kept.push({ ...line, raw: cleanObject(line.raw, "", ctx) });
  }

  return { lines: kept, dropped, findings };
}
