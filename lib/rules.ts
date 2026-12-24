// Deterministic guardrail rules. These do the redacting; Jev only
// scores before/after (see AGENTS.md). No model calls, no storage,
// no dependencies - this must run identically in tests, in route
// handlers, and (mirrored) in the exported FireLens fragments.

import type { CleanResult, Finding, GuardrailProfile, LogLine } from "./types.ts";

export const JWT = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
export const BEARER = /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi;
export const AWS_ACCESS_KEY = /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g;
export const EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
// UK National Insurance number: two letters (restricted set), six
// digits, suffix A-D. Spaces between pairs are common in logs.
export const NI_NUMBER = /\b[A-CEGHJ-PR-TW-Z]{2}\s?\d{2}\s?\d{2}\s?\d{2}\s?[A-D]\b/gi;
export const UK_POSTCODE = /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/gi;
// Candidate card numbers; Luhn check below decides, so order IDs and
// timestamps that merely look long are left alone.
export const CARD_CANDIDATE = /\b(?:\d[ -]?){12,18}\d\b/g;

function luhnOk(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (double) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
    double = !double;
  }
  return digits.length >= 13 && digits.length <= 19 && sum % 10 === 0;
}

export const HEALTHCHECK_PATHS = new Set(["/health", "/healthz", "/ready", "/live", "/ping"]);

// Findings are shown in the UI and may end up in a shared report, so
// they never carry the matched value itself - not even truncated.
// A 20-char AWS key or a short password would survive truncation whole.
function hide(value: string): string {
  return `[hidden , ${value.length} chars]`;
}

export function normaliseKey(key: string): string {
  return key.toLowerCase().replace(/[-_]/g, "");
}

export const SENSITIVE_SUFFIXES = ["password", "passwd", "secret", "apikey", "privatekey", "token"];

// Exact match on the normalised key (apiKey = api_key = x-api-key style
// variants of listed keys), plus suffix match so user_password,
// auth_token and app_secret are caught without listing every compound.
// An empty list means the toggle is off, so suffixes are skipped too.
function isSensitiveKey(key: string, remove: Set<string>): boolean {
  if (remove.size === 0) return false;
  const k = normaliseKey(key);
  if (remove.has(k)) return true;
  return SENSITIVE_SUFFIXES.some(
    (suffix) => k.length > suffix.length && k.endsWith(suffix),
  );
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
          before: hide(match), after: replacement,
        });
        return replacement;
      });
    }
  }
  if (ctx.profile.maskUkPii) {
    const uk: Array<[RegExp, string, string]> = [
      [NI_NUMBER, "pii.ni-number", "[REDACTED_NI]"],
      [UK_POSTCODE, "pii.postcode", "[REDACTED_POSTCODE]"],
    ];
    for (const [pattern, ruleId, replacement] of uk) {
      out = out.replace(pattern, (match) => {
        ctx.findings.push({
          logId: ctx.logId, ruleId, field, action: "redact",
          before: hide(match), after: replacement,
        });
        return replacement;
      });
    }
    out = out.replace(CARD_CANDIDATE, (match) => {
      if (!luhnOk(match.replace(/[ -]/g, ""))) return match;
      ctx.findings.push({
        logId: ctx.logId, ruleId: "pii.card", field, action: "redact",
        before: hide(match), after: "[REDACTED_CARD]",
      });
      return "[REDACTED_CARD]";
    });
  }
  if (ctx.profile.maskEmails) {
    out = out.replace(EMAIL, (match) => {
      const masked = maskEmail(match);
      ctx.findings.push({
        logId: ctx.logId, ruleId: "pii.email", field, action: "mask",
        before: hide(match), after: masked,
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
  const remove = new Set(ctx.profile.removeSensitiveKeys.map(normaliseKey));
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    const field = prefix ? `${prefix}.${key}` : key;
    if (isSensitiveKey(key, remove)) {
      ctx.findings.push({
        logId: ctx.logId, ruleId: "key.sensitive", field, action: "remove-key",
        before: hide(String(value)), after: "(removed)",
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
        action: "drop-line", before: "(healthcheck line)", after: "(dropped)",
      });
      dropped.push(line);
      continue;
    }
    const ctx: Ctx = { logId: line.id, profile, findings };
    kept.push({ ...line, raw: cleanObject(line.raw, "", ctx) });
  }

  return { lines: kept, dropped, findings };
}
