// FireLens extra-config fragments, generated from the same profile
// the workbench applied. Filters only — a match/output in the custom
// fragment would shadow FireLens's generated output (verified facts).
//
// Fluent Bit is primary (AWS-recommended router, provided image).
// Its modify filter cannot regex-replace values, so string redaction
// goes in a Lua filter that walks every string field; the fragment
// references guard.lua, which we export alongside it.
// Fluentd is secondary: record_transformer with Ruby gsub.

import type { GuardrailProfile } from "./types.ts";

export interface Exports {
  fluentBit: string;
  fluentBitLua: string;
  fluentd: string;
}

export function exportConfig(profile: GuardrailProfile): Exports {
  return {
    fluentBit: fluentBitFragment(profile),
    fluentBitLua: guardLua(profile),
    fluentd: fluentdFragment(profile),
  };
}

function fluentBitFragment(profile: GuardrailProfile): string {
  const parts = [
    "# FireLens Guard — extra config fragment (filters only).",
    "# Point FireLens config-file-value at this file; keep guard.lua beside it.",
  ];
  if (profile.dropHealthchecks) {
    parts.push(
      "",
      "[FILTER]",
      "    Name    grep",
      "    Match   *",
      "    Exclude path /health",
      "    Exclude path /healthz",
      "    Exclude user_agent ELB-HealthChecker",
    );
  }
  if (profile.removeSensitiveKeys.length > 0) {
    parts.push("", "[FILTER]", "    Name    modify", "    Match   *");
    for (const key of profile.removeSensitiveKeys) {
      parts.push(`    Remove  ${key}`);
    }
  }
  if (profile.redactSecrets || profile.maskEmails) {
    parts.push(
      "",
      "[FILTER]",
      "    Name    lua",
      "    Match   *",
      "    script  guard.lua",
      "    call    guard_redact",
    );
  }
  return parts.join("\n") + "\n";
}

function guardLua(profile: GuardrailProfile): string {
  const subs: string[] = [];
  if (profile.redactSecrets) {
    subs.push(
      '    s = s:gsub("eyJ[%w_-]+%.[%w_-]+%.[%w_-]+", "[REDACTED_JWT]")',
      '    s = s:gsub("[Bb]earer%s+[%w._~+/=-]+", "Bearer [REDACTED]")',
      '    s = s:gsub("AKIA[%u%d]+", "[REDACTED_AWS_KEY]")',
      '    s = s:gsub("ASIA[%u%d]+", "[REDACTED_AWS_KEY]")',
    );
  }
  if (profile.maskEmails) {
    subs.push(
      '    s = s:gsub("([%w._%%+-])[%w._%%+-]*@([%w.-]+%.%a+)", "%1***@%2")',
    );
  }
  return [
    "-- FireLens Guard redaction. Mirrors lib/rules.ts — keep in sync.",
    "local function clean(s)",
    ...subs,
    "    return s",
    "end",
    "",
    "local function walk(v)",
    '    if type(v) == "string" then return clean(v) end',
    '    if type(v) == "table" then',
    "        for k, item in pairs(v) do v[k] = walk(item) end",
    "    end",
    "    return v",
    "end",
    "",
    "function guard_redact(tag, timestamp, record)",
    "    return 1, timestamp, walk(record)",
    "end",
    "",
  ].join("\n");
}

function fluentdFragment(profile: GuardrailProfile): string {
  const parts = [
    "# FireLens Guard — extra config fragment (filters only).",
    "# Fluentd is the secondary router; Fluent Bit is AWS-recommended.",
  ];
  if (profile.dropHealthchecks) {
    parts.push(
      "",
      "<filter **>",
      "  @type grep",
      "  <exclude>",
      "    key path",
      "    pattern ^/(health|healthz|ready|live|ping)$",
      "  </exclude>",
      "</filter>",
    );
  }
  const records: string[] = [];
  if (profile.redactSecrets) {
    records.push(
      "    log ${record['log'].to_s.gsub(/eyJ[\\w-]+\\.[\\w-]+\\.[\\w-]+/, '[REDACTED_JWT]')}",
    );
  }
  if (profile.maskEmails) {
    records.push(
      "    log ${record['log'].to_s.gsub(/([\\w.+-])[\\w.+-]*@([\\w.-]+\\.[A-Za-z]+)/, '\\\\1***@\\\\2')}",
    );
  }
  if (records.length > 0 || profile.removeSensitiveKeys.length > 0) {
    parts.push("", "<filter **>", "  @type record_transformer", "  enable_ruby true");
    if (profile.removeSensitiveKeys.length > 0) {
      parts.push(`  remove_keys ${profile.removeSensitiveKeys.join(",")}`);
    }
    if (records.length > 0) {
      parts.push("  <record>", ...records, "  </record>");
    }
    parts.push("</filter>");
  }
  return parts.join("\n") + "\n";
}
