// Parsing and validation for pasted JSON logs (NDJSON or JSON array).
// Shared by the UI, /api/audit, and unit tests. Never stores raw logs.

import { LIMITS, type LogLine } from "./types.ts";

export interface ParseResult {
  lines: LogLine[];
  error?: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function parsePastedLogs(input: string): ParseResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { lines: [], error: "Paste one JSON log per line, or a JSON array of objects." };
  }

  const byteLength = new TextEncoder().encode(trimmed).byteLength;
  if (byteLength > LIMITS.maxPasteBytes) {
    return {
      lines: [],
      error: `Paste is too large (${byteLength} bytes). Keep it under ${LIMITS.maxPasteBytes} bytes.`,
    };
  }

  let items: unknown[];
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (!Array.isArray(parsed)) {
        return { lines: [], error: "Expected a JSON array of log objects." };
      }
      items = parsed;
    } catch {
      return { lines: [], error: "Could not parse JSON array. Check commas and quotes." };
    }
  } else {
    items = [];
    const rawLines = trimmed.split(/\r?\n/);
    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i].trim();
      if (!line) continue;
      try {
        items.push(JSON.parse(line));
      } catch {
        return {
          lines: [],
          error: `Line ${i + 1} is not valid JSON. Paste one JSON object per line.`,
        };
      }
    }
  }

  if (items.length === 0) {
    return { lines: [], error: "No log objects found." };
  }

  if (items.length > LIMITS.maxBatchLines) {
    return {
      lines: [],
      error: `Batch capped at ${LIMITS.maxBatchLines} lines (got ${items.length}). Trim the input and try again.`,
    };
  }

  const lines: LogLine[] = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!isPlainObject(item)) {
      return {
        lines: [],
        error: `Entry ${i + 1} must be a JSON object (e.g. {"message":"..."}).`,
      };
    }
    lines.push({
      id: `paste-${i + 1}`,
      raw: item,
      source: "paste",
    });
  }

  return { lines };
}
