// TypeSafe Jev auditor implementing the Auditor interface (server-side only).
// Calls POST https://api.typesafe.ai/v1/systemone with pinned jev-1.16.0.
// Jev only scores logs - deterministic rules in lib/rules.ts do the redacting.

import type {
  AttackType,
  AuditBatchResult,
  Auditor,
  AuditUsage,
  AuditVerdict,
  LogLine,
} from "./types.ts";

export const JEV_ENDPOINT = "https://api.typesafe.ai/v1/systemone";
export const JEV_MODEL = "jev-1.16.0";
// Standard published input pricing ($0.042 / 1M input tokens; output free).
// Promo pricing ($0.021) runs to 31 Dec 2026 - using the standard rate avoids under-reporting.
const INPUT_COST_PER_TOKEN = 0.042 / 1_000_000;
const DEFAULT_CONCURRENCY = 5;

const ATTACK_OPTIONS: AttackType[] = [
  "none",
  "sqli_probe",
  "auth_bruteforce",
  "ssrf_attempt",
  "malformed_payload",
];

const RISK_LEVELS = [
  "Low risk: routine operational log with no secrets, personal data, or attack indicators.",
  "Moderate risk: contains minor personal data or noisy suspicious input.",
  "High risk: contains sensitive personal data, active attack indicators, or possible secret material.",
  "Critical risk: exposes credentials, tokens, private keys, payment cards, or severe attack payloads.",
];

export const JEV_QUESTIONS = {
  has_pii: {
    type: "noul",
    instructions:
      "Does this log contain personal data such as an email address, National Insurance number, postcode, payment card, IP linked to a user, or credentials?",
  },
  has_secret: {
    type: "noul",
    instructions:
      "Does this log expose a secret value such as a JWT, bearer token, API key, AWS access key, password, cookie, or private key? Ignore already-redacted placeholders like [REDACTED_JWT] or [REDACTED_AWS_KEY].",
  },
  attack_type: {
    type: "choice",
    instructions: "Which attack pattern best matches this log line?",
    criteria: {
      none: "Routine traffic or operational log with no attack pattern.",
      sqli_probe: "SQL injection attempt such as quotes, OR 1=1, UNION SELECT, or SQL comments.",
      auth_bruteforce: "Repeated failed logins, credential stuffing, or brute-force authentication.",
      ssrf_attempt:
        "Server-side request forgery targeting internal IPs, metadata endpoints, or localhost.",
      malformed_payload: "Broken, fuzzing, or unexpected payload structure probing for parser bugs.",
    },
  },
  risk_score: {
    type: "score",
    instructions: "Rate the security and privacy risk of writing this log line to a shared log store.",
    criteria: RISK_LEVELS,
  },
} as const;

interface JevResponse {
  model?: string;
  answers?: {
    has_pii?: { type?: string; noul?: number };
    has_secret?: { type?: string; noul?: number };
    attack_type?: {
      type?: string;
      choice?: string;
      probabilities?: Record<string, number>;
      confidence?: number;
    };
    risk_score?: {
      type?: string;
      score?: number;
      probabilities?: number[] | Record<string, number>;
      confidence?: number;
    };
  };
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
  };
}

export function estimateJevCostUsd(inputTokens: number): number {
  return Math.max(0, inputTokens) * INPUT_COST_PER_TOKEN;
}

function clamp01(n: unknown): number {
  if (typeof n !== "number" || Number.isNaN(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

function normaliseAttack(value: unknown): AttackType {
  if (typeof value === "string" && ATTACK_OPTIONS.includes(value as AttackType)) {
    return value as AttackType;
  }
  return "none";
}

function normaliseRiskProbs(value: unknown): number[] {
  if (Array.isArray(value)) {
    return value.map((v) => clamp01(v));
  }
  if (value !== null && typeof value === "object") {
    return Object.values(value).map((v) => clamp01(v));
  }
  return [];
}

function isScore(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

// A missing answer must not turn into 0, which reads as "clean" on the
// scorecard. Throw instead; the route falls back to rules only.
function assertComplete(answers: NonNullable<JevResponse["answers"]>): void {
  const missing: string[] = [];
  if (!isScore(answers.has_pii?.noul)) missing.push("has_pii");
  if (!isScore(answers.has_secret?.noul)) missing.push("has_secret");
  if (!ATTACK_OPTIONS.includes(answers.attack_type?.choice as AttackType)) missing.push("attack_type");
  if (!isScore(answers.risk_score?.score)) missing.push("risk_score");
  if (missing.length > 0) {
    throw new Error(`Jev reply had missing or invalid answers: ${missing.join(", ")}`);
  }
}

function parseVerdict(logId: string, data: JevResponse): { verdict: AuditVerdict; usage: AuditUsage } {
  const answers = data?.answers ?? {};
  assertComplete(answers);
  const attackConf = clamp01(answers.attack_type?.confidence);
  const riskConf = clamp01(answers.risk_score?.confidence);
  const confidence =
    answers.risk_score?.confidence !== undefined && answers.attack_type?.confidence !== undefined
      ? (riskConf + attackConf) / 2
      : answers.risk_score?.confidence !== undefined
        ? riskConf
        : attackConf;

  const attackProbabilities: Record<string, number> = {};
  if (answers.attack_type?.probabilities) {
    for (const [k, v] of Object.entries(answers.attack_type.probabilities)) {
      attackProbabilities[k] = clamp01(v);
    }
  }

  const rawScore = answers.risk_score?.score;
  const riskScore =
    typeof rawScore === "number" && !Number.isNaN(rawScore)
      ? Math.min(3, Math.max(0, rawScore))
      : 0;

  return {
    verdict: {
      logId,
      hasPii: clamp01(answers.has_pii?.noul),
      hasSecret: clamp01(answers.has_secret?.noul),
      attackType: normaliseAttack(answers.attack_type?.choice),
      attackProbabilities,
      riskScore,
      riskProbabilities: normaliseRiskProbs(answers.risk_score?.probabilities),
      confidence,
    },
    usage: {
      inputTokens: Math.max(0, data.usage?.input_tokens ?? 0),
      outputTokens: Math.max(0, data.usage?.output_tokens ?? 0),
    },
  };
}

export interface JevAuditorOptions {
  apiKey: string;
  model?: string;
  endpoint?: string;
  concurrency?: number;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export function createJevAuditor(options: JevAuditorOptions): Auditor {
  const model = options.model ?? JEV_MODEL;
  const endpoint = options.endpoint ?? JEV_ENDPOINT;
  const concurrency = Math.max(1, options.concurrency ?? DEFAULT_CONCURRENCY);
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 15_000;

  async function auditOne(line: LogLine): Promise<{ verdict: AuditVerdict; usage: AuditUsage; model: string }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${options.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          state: line.raw,
          questions: JEV_QUESTIONS,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        throw new Error(`Jev API returned ${response.status}: ${text.slice(0, 160)}`);
      }

      const data = (await response.json()) as JevResponse;
      const parsed = parseVerdict(line.id, data);
      return { ...parsed, model: data.model ?? model };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async audit(lines: LogLine[]): Promise<AuditBatchResult> {
      if (lines.length === 0) {
        return { verdicts: [], usage: { inputTokens: 0, outputTokens: 0 }, model };
      }

      const results: Array<{ verdict: AuditVerdict; usage: AuditUsage; model: string }> = new Array(
        lines.length,
      );
      let nextIndex = 0;

      async function worker() {
        while (nextIndex < lines.length) {
          const idx = nextIndex++;
          results[idx] = await auditOne(lines[idx]);
        }
      }

      const workers = Array.from({ length: Math.min(concurrency, lines.length) }, () => worker());
      await Promise.all(workers);

      const verdicts: AuditVerdict[] = [];
      let inputTokens = 0;
      let outputTokens = 0;
      let resolvedModel = model;

      for (const r of results) {
        verdicts.push(r.verdict);
        inputTokens += r.usage.inputTokens;
        outputTokens += r.usage.outputTokens;
        if (r.model) resolvedModel = r.model;
      }

      return { verdicts, usage: { inputTokens, outputTokens }, model: resolvedModel };
    },
  };
}
