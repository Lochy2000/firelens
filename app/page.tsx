"use client";

// First workbench screen. Presets, toggles, before/after and exports
// run on the tested core in lib/. Model calls (Nova generation, Jev
// audit) plug in later as route handlers; nothing here stores logs.

import { useMemo, useState } from "react";
import { exportConfig } from "../lib/exporters.ts";
import { PRESETS } from "../lib/presets.ts";
import { cleanLogs } from "../lib/rules.ts";
import { DEFAULT_PROFILE, type GuardrailProfile } from "../lib/types.ts";

type ToggleKey = "redactSecrets" | "maskEmails" | "maskUkPii" | "dropHealthchecks";

const TOGGLES: { key: ToggleKey; label: string }[] = [
  { key: "redactSecrets", label: "Redact secrets" },
  { key: "maskEmails", label: "Mask emails" },
  { key: "maskUkPii", label: "Mask UK PII (NI, postcode, card)" },
  { key: "dropHealthchecks", label: "Drop healthchecks" },
];

// Sensitive-key removal lives in the profile as a list, not a boolean.
// The toggle swaps between the default list and an empty one, so turning
// every guardrail off really does show the raw batch again.
const SENSITIVE_KEYS_TOGGLE = {
  label: "Remove sensitive keys (password, token, ...)",
};

const EXPORT_TABS = [
  { key: "fluentBit", label: "Fluent Bit" },
  { key: "fluentBitLua", label: "guard.lua" },
  { key: "fluentd", label: "Fluentd" },
] as const;

function show(lines: { raw: Record<string, unknown> }[]): string {
  return lines.map((l) => JSON.stringify(l.raw)).join("\n");
}

export default function Home() {
  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const [profile, setProfile] = useState<GuardrailProfile>(DEFAULT_PROFILE);
  const [tab, setTab] = useState<(typeof EXPORT_TABS)[number]["key"]>("fluentBit");
  const [copied, setCopied] = useState(false);

  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
  const result = useMemo(() => cleanLogs(preset.lines, profile), [preset, profile]);
  const exports_ = useMemo(() => exportConfig(profile), [profile]);

  return (
    <main>
      <header>
        <h1>FireLens Guard</h1>
        <p className="lede">
          Your logs leak more than you think. Pick a synthetic batch, switch
          guardrails on and off, see what gets caught, then export the
          FireLens config that does the same job in production. Rules
          redact; nothing here claims zero leakage.
        </p>
      </header>

      <section aria-label="Preset batch">
        <h2>1. Dirty batch (synthetic)</h2>
        <div className="presets">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              aria-pressed={p.id === presetId}
              onClick={() => setPresetId(p.id)}
            >
              {p.title}
            </button>
          ))}
        </div>
        <p className="blurb">{preset.blurb}</p>
      </section>

      <section aria-label="Guardrails">
        <h2>2. Guardrails</h2>
        <div className="toggles">
          {TOGGLES.map((t) => (
            <label key={t.key}>
              <input
                type="checkbox"
                checked={profile[t.key]}
                onChange={(e) =>
                  setProfile({ ...profile, [t.key]: e.target.checked })
                }
              />
              {t.label}
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              checked={profile.removeSensitiveKeys.length > 0}
              onChange={(e) =>
                setProfile({
                  ...profile,
                  removeSensitiveKeys: e.target.checked
                    ? DEFAULT_PROFILE.removeSensitiveKeys
                    : [],
                })
              }
            />
            {SENSITIVE_KEYS_TOGGLE.label}
          </label>
        </div>
      </section>

      <section className="grid" aria-label="Before and after">
        <div className="panel">
          <h2>
            Before <span className="count">{preset.lines.length} lines</span>
          </h2>
          <pre>{show(preset.lines)}</pre>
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
        Synthetic preset data only for now; nothing is stored. Jev
        before/after scoring, Nova-generated batches and paste-your-own
        logs land next.
      </footer>
    </main>
  );
}
