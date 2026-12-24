"use client";

// Workbench screen: presets or pasted JSON logs, deterministic guardrail
// toggles, live Jev before/after scoring via /api/audit, and FireLens
// export fragments. Nothing here stores raw logs.

import { useMemo, useState } from "react";
import { exportConfig } from "../lib/exporters.ts";
import { parsePastedLogs } from "../lib/parse.ts";
import { PRESETS } from "../lib/presets.ts";
import { cleanLogs } from "../lib/rules.ts";
import {
  DEFAULT_PROFILE,
  LIMITS,
  type AuditMeta,
  type AuditVerdict,
  type GuardrailProfile,
} from "../lib/types.ts";

type ToggleKey = "redactSecrets" | "maskEmails" | "maskUkPii" | "dropHealthchecks";
type InputMode = "preset" | "paste";

const TOGGLES: { key: ToggleKey; label: string }[] = [
  { key: "redactSecrets", label: "Redact secrets" },
  { key: "maskEmails", label: "Mask emails" },
  { key: "maskUkPii", label: "Mask UK PII (NI, postcode, card)" },
  { key: "dropHealthchecks", label: "Drop healthchecks" },
];

const SENSITIVE_KEYS_TOGGLE = {
  label: "Remove sensitive keys (password, token, ...)",
};

const EXPORT_TABS = [
  { key: "fluentBit", label: "Fluent Bit" },
  { key: "fluentBitLua", label: "guard.lua" },
  { key: "fluentd", label: "Fluentd" },
  { key: "fluentdPlugin", label: "guard.rb" },
] as const;

const SAMPLE_PASTE =
  '{"level":"info","service":"auth","message":"login ok for alex@example.co.uk"}\n' +
  '{"level":"error","service":"api","authorization":"Bearer abcdefgh12345678","message":"upstream timeout"}';

function show(lines: { raw: Record<string, unknown> }[]): string {
  return lines.map((l) => JSON.stringify(l.raw)).join("\n");
}

function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

function avg(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

interface AuditResponse {
  before: AuditVerdict[];
  after: AuditVerdict[];
  meta: AuditMeta;
}

export default function Home() {
  const [mode, setMode] = useState<InputMode>("preset");
  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const [pasteText, setPasteText] = useState(SAMPLE_PASTE);
  const [profile, setProfile] = useState<GuardrailProfile>(DEFAULT_PROFILE);
  const [tab, setTab] = useState<(typeof EXPORT_TABS)[number]["key"]>("fluentBit");
  const [copied, setCopied] = useState(false);

  const [auditing, setAuditing] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditResult, setAuditResult] = useState<AuditResponse | null>(null);

  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
  const parsedPaste = useMemo(
    () => (mode === "paste" ? parsePastedLogs(pasteText) : { lines: [] }),
    [mode, pasteText],
  );
  const activeLines = mode === "preset" ? preset.lines : parsedPaste.lines;
  const result = useMemo(() => cleanLogs(activeLines, profile), [activeLines, profile]);
  const exports_ = useMemo(() => exportConfig(profile), [profile]);

  function clearAudit() {
    setAuditResult(null);
    setAuditError(null);
  }

  async function runAudit() {
    if (activeLines.length === 0) return;
    setAuditing(true);
    setAuditError(null);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines: activeLines, profile }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuditError(typeof data.error === "string" ? data.error : "Audit request failed.");
        setAuditResult(null);
        return;
      }
      setAuditResult({ before: data.before ?? [], after: data.after ?? [], meta: data.meta });
    } catch {
      setAuditError("Could not reach /api/audit.");
      setAuditResult(null);
    } finally {
      setAuditing(false);
    }
  }

  // Average the same lines on both sides. Counting dropped lines only in
  // "before" can make a cleaned batch look worse.
  const afterIds = new Set(auditResult?.after.map((v) => v.logId));
  const beforeKept = auditResult?.before.filter((v) => afterIds.has(v.logId)) ?? [];
  const droppedCount = (auditResult?.before.length ?? 0) - beforeKept.length;
  const beforeAvgPii = avg(beforeKept.map((v) => v.hasPii));
  const afterAvgPii = auditResult ? avg(auditResult.after.map((v) => v.hasPii)) : 0;
  const beforeAvgSecret = avg(beforeKept.map((v) => v.hasSecret));
  const afterAvgSecret = auditResult ? avg(auditResult.after.map((v) => v.hasSecret)) : 0;
  const beforeAvgRisk = avg(beforeKept.map((v) => v.riskScore));
  const afterAvgRisk = auditResult ? avg(auditResult.after.map((v) => v.riskScore)) : 0;

  return (
    <main>
      <header>
        <h1>FireLens Guard</h1>
        <p className="lede">
          Your logs leak more than you think. Pick a synthetic batch or paste
          your own JSON logs, flip guardrails, run a Jev before/after score,
          then export the FireLens config. Rules redact; Jev only scores.
          Nothing here claims zero leakage or stores raw logs.
        </p>
      </header>

      <section aria-label="Log source">
        <h2>1. Log batch</h2>
        <div className="presets">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              aria-pressed={mode === "preset" && p.id === presetId}
              onClick={() => {
                setMode("preset");
                setPresetId(p.id);
                clearAudit();
              }}
            >
              {p.title}
            </button>
          ))}
          <button
            aria-pressed={mode === "paste"}
            onClick={() => {
              setMode("paste");
              clearAudit();
            }}
          >
            Paste JSON logs
          </button>
        </div>

        {mode === "preset" ? (
          <p className="blurb">{preset.blurb}</p>
        ) : (
          <div className="paste-box">
            <label htmlFor="paste-input" className="blurb">
              One JSON object per line (or a JSON array). Capped at{" "}
              {LIMITS.maxBatchLines} lines / {LIMITS.maxPasteBytes / 1024} KB.
              Never stored.
            </label>
            <textarea
              id="paste-input"
              rows={5}
              value={pasteText}
              onChange={(e) => {
                setPasteText(e.target.value);
                clearAudit();
              }}
              spellCheck={false}
            />
            {parsedPaste.error && <p className="error">{parsedPaste.error}</p>}
          </div>
        )}
      </section>

      <section aria-label="Guardrails">
        <h2>2. Guardrails</h2>
        <div className="toggles">
          {TOGGLES.map((t) => (
            <label key={t.key}>
              <input
                type="checkbox"
                checked={profile[t.key]}
                onChange={(e) => {
                  setProfile({ ...profile, [t.key]: e.target.checked });
                  clearAudit();
                }}
              />
              {t.label}
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              checked={profile.removeSensitiveKeys.length > 0}
              onChange={(e) => {
                setProfile({
                  ...profile,
                  removeSensitiveKeys: e.target.checked
                    ? DEFAULT_PROFILE.removeSensitiveKeys
                    : [],
                });
                clearAudit();
              }}
            />
            {SENSITIVE_KEYS_TOGGLE.label}
          </label>
        </div>

        <div className="audit-bar">
          <button
            className="primary"
            disabled={auditing || activeLines.length === 0}
            onClick={runAudit}
          >
            {auditing ? "Auditing with Jev..." : "Audit before & after with Jev"}
          </button>
          <span className="hint">
            Scores probabilities and confidence only (not a zero-leakage guarantee).
          </span>
        </div>

        {auditError && <p className="error">{auditError}</p>}

        {auditResult && !auditResult.meta.jevUsed && (
          <p className="blurb">
            Jev unavailable: {auditResult.meta.jevUnavailableReason} Deterministic
            rule results below are still live.
          </p>
        )}

        {auditResult && auditResult.meta.jevUsed && (
          <div className="scorecard panel" aria-label="Jev before and after scorecard">
            <h2>
              Jev scorecard ({auditResult.meta.jevModel})
              <span className="count ok">
                {auditResult.meta.inputTokens} in / {auditResult.meta.outputTokens}{" "}
                out tokens (~${auditResult.meta.costEstimateUsd.toFixed(6)})
              </span>
            </h2>
            {droppedCount > 0 && (
              <p className="blurb">
                {beforeKept.length > 0
                  ? `Averages cover the ${beforeKept.length} kept lines. ${droppedCount} dropped, listed below.`
                  : "Every line was dropped, so there is nothing to average."}
              </p>
            )}
            {beforeKept.length > 0 && <div className="score-grid">
              <div>
                <div className="metric-label">Avg PII prob</div>
                <div className="metric-value">
                  {pct(beforeAvgPii)} → {pct(afterAvgPii)}
                </div>
              </div>
              <div>
                <div className="metric-label">Avg secret prob</div>
                <div className="metric-value">
                  {pct(beforeAvgSecret)} → {pct(afterAvgSecret)}
                </div>
              </div>
              <div>
                <div className="metric-label">Avg risk (0–3)</div>
                <div className="metric-value">
                  {beforeAvgRisk.toFixed(2)} → {afterAvgRisk.toFixed(2)}
                </div>
              </div>
            </div>}
            <ul className="findings">
              {auditResult.before.map((b) => {
                const a = auditResult.after.find((v) => v.logId === b.logId);
                return (
                  <li key={b.logId}>
                    <strong>{b.logId}</strong>: PII {pct(b.hasPii)} →{" "}
                    {a ? pct(a.hasPii) : "dropped"} | Secret {pct(b.hasSecret)} →{" "}
                    {a ? pct(a.hasSecret) : "dropped"} | Risk{" "}
                    {b.riskScore.toFixed(2)} → {a ? a.riskScore.toFixed(2) : "dropped"}{" "}
                    | Attack {b.attackType} | Conf {pct(b.confidence)}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      <section className="grid" aria-label="Before and after">
        <div className="panel">
          <h2>
            Before <span className="count">{activeLines.length} lines</span>
          </h2>
          <pre>{show(activeLines)}</pre>
        </div>
        <div className="panel">
          <h2>
            After{" "}
            <span className="count ok">
              {result.findings.length} findings, {result.dropped.length} dropped
            </span>
          </h2>
          <pre>{show(result.lines)}</pre>
          {result.findings.length > 0 && (
            <ul className="findings">
              {result.findings.map((f, i) => (
                <li key={i}>
                  {f.action} - {f.ruleId}
                  {f.field ? ` - ${f.field}` : ""} - was {f.before}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section aria-label="Export">
        <h2>3. Export for FireLens</h2>
        <div className="tabs">
          {EXPORT_TABS.map((t) => (
            <button
              key={t.key}
              aria-pressed={t.key === tab}
              onClick={() => {
                setTab(t.key);
                setCopied(false);
              }}
            >
              {t.label}
            </button>
          ))}
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(exports_[tab]);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? "Copied" : "Copy config"}
          </button>
        </div>
        <div className="panel">
          <pre>{exports_[tab]}</pre>
        </div>
      </section>

      <footer>
        Nothing is stored or logged server-side. Nova Micro generation plugs in
        behind the LogSource interface once AWS Bedrock access clears.
      </footer>
    </main>
  );
}
