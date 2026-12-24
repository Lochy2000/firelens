// Server-side audit route. Runs deterministic rules and (when enabled)
// scores before/after logs with TypeSafe Jev. Never stores or logs raw lines.

import { NextResponse } from "next/server";
import { exportConfig } from "../../../lib/exporters.ts";
import { createJevAuditor, estimateJevCostUsd, JEV_MODEL } from "../../../lib/jev.ts";
import { cleanLogs } from "../../../lib/rules.ts";
import {
  DEFAULT_PROFILE,
  LIMITS,
  type AuditMeta,
  type AuditVerdict,
  type GuardrailProfile,
  type LogLine,
} from "../../../lib/types.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function sanitiseProfile(input: unknown): GuardrailProfile {
  if (!isPlainObject(input)) return DEFAULT_PROFILE;
  return {
    redactSecrets: typeof input.redactSecrets === "boolean" ? input.redactSecrets : true,
    maskEmails: typeof input.maskEmails === "boolean" ? input.maskEmails : true,
    maskUkPii: typeof input.maskUkPii === "boolean" ? input.maskUkPii : true,
    dropHealthchecks:
      typeof input.dropHealthchecks === "boolean" ? input.dropHealthchecks : true,
    removeSensitiveKeys: Array.isArray(input.removeSensitiveKeys)
      ? input.removeSensitiveKeys.filter((k): k is string => typeof k === "string").slice(0, 64)
      : DEFAULT_PROFILE.removeSensitiveKeys,
  };
}

function sanitiseLines(input: unknown): { lines: LogLine[]; error?: string } {
  if (!Array.isArray(input) || input.length === 0) {
    return { lines: [], error: "Provide at least one log line." };
  }
  if (input.length > LIMITS.maxBatchLines) {
    return {
      lines: [],
      error: `Batch capped at ${LIMITS.maxBatchLines} lines (got ${input.length}).`,
    };
  }
  const lines: LogLine[] = [];
  for (let i = 0; i < input.length; i++) {
    const item = input[i];
    if (!isPlainObject(item) || !isPlainObject(item.raw)) {
      return { lines: [], error: `Log entry ${i + 1} must be an object with a raw JSON object.` };
    }
    const source =
      item.source === "preset" || item.source === "paste" || item.source === "nova"
        ? item.source
        : "paste";
    const id = typeof item.id === "string" && item.id.length <= 64 ? item.id : `log-${i + 1}`;
    lines.push({ id, raw: item.raw, source });
  }
  return { lines };
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > LIMITS.maxPasteBytes * 2) {
    return NextResponse.json(
      { error: "Request body exceeds the paste size cap." },
      { status: 413 },
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!isPlainObject(body)) {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const { lines, error } = sanitiseLines(body.lines);
  if (error) {
    return NextResponse.json({ error }, { status: 400 });
  }

  const profile = sanitiseProfile(body.profile);
  const cleaned = cleanLogs(lines, profile);
  const exports_ = exportConfig(profile);

  const killSwitchOn = process.env.DISABLE_MODELS === "true";
  const apiKey = process.env.TYPESAFE_API_KEY?.trim();

  let before: AuditVerdict[] = [];
  let after: AuditVerdict[] = [];
  const meta: AuditMeta = {
    jevModel: JEV_MODEL,
    jevUsed: false,
    fallbackUsed: false,
    inputTokens: 0,
    outputTokens: 0,
    costEstimateUsd: 0,
  };

  if (killSwitchOn) {
    meta.fallbackUsed = true;
    meta.jevUnavailableReason = "Model calls are turned off by DISABLE_MODELS.";
  } else if (!apiKey) {
    meta.fallbackUsed = true;
    meta.jevUnavailableReason = "TYPESAFE_API_KEY is not configured on the server.";
  } else {
    try {
      const auditor = createJevAuditor({ apiKey });
      const [beforeRes, afterRes] = await Promise.all([
        auditor.audit(lines),
        auditor.audit(cleaned.lines),
      ]);
      before = beforeRes.verdicts;
      after = afterRes.verdicts;
      meta.jevModel = afterRes.model || beforeRes.model || JEV_MODEL;
      meta.jevUsed = true;
      meta.inputTokens = beforeRes.usage.inputTokens + afterRes.usage.inputTokens;
      meta.outputTokens = beforeRes.usage.outputTokens + afterRes.usage.outputTokens;
      meta.costEstimateUsd = estimateJevCostUsd(meta.inputTokens);
    } catch (err) {
      // Do not echo raw error payloads that might include request state.
      const status = err instanceof Error ? err.message.match(/returned (\d{3})/)?.[1] : undefined;
      console.error("Jev audit failed", status ? `(HTTP ${status})` : "(network/parse error)");
      meta.fallbackUsed = true;
      meta.jevUnavailableReason = status
        ? `Jev audit failed (HTTP ${status}); showing deterministic rule results only.`
        : "Jev audit failed; showing deterministic rule results only.";
    }
  }

  return NextResponse.json({
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    lines: cleaned.lines,
    dropped: cleaned.dropped,
    findings: cleaned.findings,
    before,
    after,
    exports: exports_,
    meta,
  });
}
