import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { GeminiErrorCategory, InvestigationResult, RetryEligibility } from "@/lib/contracts";

export type HermesRun = {
  id?: string;
  output: Record<string, unknown>;
  events?: unknown;
  mode: "runs-api" | "disabled";
};

const agentResultKeys = new Set([
  "failureReproduced", "observedStatus", "rootCause", "confidence", "sourceIds", "conflicts", "recommendedAction",
  "changedFiles", "productionChanged", "branch", "summary",
  "status", "productionStatus", "previewStatus", "checksPassed", "checksFailed", "pullRequestUrl",
]);

function balancedObjects(text: string) {
  const objects: Record<string, unknown>[] = [];
  // Agent transcripts can include tool logs before/after their required JSON.
  // Parse balanced object candidates rather than relying on a greedy regex.
  for (let start = 0; start < text.length; start += 1) {
    if (text[start] !== "{") continue;
    let depth = 0;
    let quoted = false;
    let escaped = false;
    for (let end = start; end < text.length; end += 1) {
      const character = text[end];
      if (quoted) {
        if (escaped) escaped = false;
        else if (character === "\\") escaped = true;
        else if (character === "\"") quoted = false;
        continue;
      }
      if (character === "\"") quoted = true;
      else if (character === "{") depth += 1;
      else if (character === "}" && --depth === 0) {
        try {
          const result = JSON.parse(text.slice(start, end + 1));
          if (result && typeof result === "object" && !Array.isArray(result)) objects.push(result as Record<string, unknown>);
        } catch { /* keep searching for a valid object */ }
        break;
      }
    }
  }
  return objects;
}

function extractJson(value: unknown): Record<string, unknown> | undefined {
  const candidates: Record<string, unknown>[] = [];
  const seen = new Set<unknown>();

  const visit = (current: unknown, depth = 0) => {
    if (depth > 8 || current === null || current === undefined) return;
    if (typeof current === "string") {
      const text = current.trim();
      if (!text) return;
      try { visit(JSON.parse(text), depth + 1); } catch { /* it may be a transcript, not a JSON document */ }
      for (const fenced of text.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)) visit(fenced[1], depth + 1);
      for (const object of balancedObjects(text)) visit(object, depth + 1);
      return;
    }
    if (typeof current !== "object" || seen.has(current)) return;
    seen.add(current);
    if (Array.isArray(current)) {
      for (const item of current) visit(item, depth + 1);
      return;
    }
    const object = current as Record<string, unknown>;
    candidates.push(object);
    for (const item of Object.values(object)) visit(item, depth + 1);
  };

  visit(value);
  return candidates
    .map((candidate, index) => ({
      candidate,
      index,
      score: Object.keys(candidate).filter((key) => agentResultKeys.has(key)).length,
    }))
    // Prefer a complete agent result embedded in a Runs API envelope, but keep
    // the original object as a fallback for future result schemas.
    .sort((left, right) => right.score - left.score || right.index - left.index)[0]?.candidate;
}

function describeOutput(value: unknown) {
  if (typeof value === "string") return `text response (${value.trim().length} characters)`;
  if (Array.isArray(value)) return `array response (${value.length} items)`;
  if (value && typeof value === "object") return `object response (keys: ${Object.keys(value as Record<string, unknown>).slice(0, 8).join(", ") || "none"})`;
  return `${typeof value} response`;
}

type HermesApiConfig = { base: string; headers: HeadersInit };

export function isHermesExecutionEnabled(): boolean {
  return process.env.CAUSALSHIELD_ENABLE_HERMES_API === "true" && Boolean(process.env.HERMES_API_BASE_URL && process.env.HERMES_API_KEY);
}

function getApiConfig(): HermesApiConfig | undefined {
  if (process.env.CAUSALSHIELD_ENABLE_HERMES_API !== "true") return undefined;
  const baseUrl = process.env.HERMES_API_BASE_URL;
  const apiKey = process.env.HERMES_API_KEY;
  if (!baseUrl && !apiKey) return undefined;
  if (!baseUrl || !apiKey) throw new Error("Hermes Runs API configuration is incomplete.");
  return {
    base: baseUrl.replace(/\/$/, ""),
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
  };
}

export async function startHermesRun(input: string) {
  const config = getApiConfig();
  if (!config) {
    throw new Error("Hermes execution is disabled in local demo mode. Configure a restricted provider API to enable bounded investigation.");
  }
  const response = await fetch(`${config.base}/v1/runs`, {
    method: "POST",
    headers: config.headers,
    body: JSON.stringify({ input }),
  });
  if (!response.ok) throw new Error(`Hermes run start failed: ${response.status}`);
  const started = await response.json() as { id?: string };
  if (!started.id) throw new Error("Hermes run did not return an id.");
  return started;
}

async function runViaApi(prompt: string): Promise<HermesRun> {
  const config = getApiConfig();
  if (!config) throw new Error("Hermes Runs API is not configured.");
  const started = await startHermesRun(prompt);
  for (let attempt = 0; attempt < 150; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const statusResponse = await fetch(`${config.base}/v1/runs/${started.id}`, { headers: config.headers });
    if (!statusResponse.ok) throw new Error(`Hermes run status failed: ${statusResponse.status}`);
    const status = await statusResponse.json() as { status?: string; output?: unknown; result?: unknown; error?: string };
    if (status.status === "completed") {
      // Event retrieval is part of the Runs API contract. Read it before
      // accepting a terminal result so the workflow records real run activity.
      const eventsResponse = await fetch(`${config.base}/v1/runs/${started.id}/events`, { headers: config.headers });
      if (!eventsResponse.ok) throw new Error(`Hermes events failed: ${eventsResponse.status}`);
      const events = await eventsResponse.json();
      const result = status.output ?? status.result;
      const output = extractJson(result);
      if (!output) throw new Error(`Hermes completed without a parseable JSON object in its ${describeOutput(result)}.`);
      return { id: started.id, output, events, mode: "runs-api" };
    }
    if (status.status === "failed" || status.status === "cancelled") throw new Error(status.error || `Hermes run ${status.status}.`);
  }
  throw new Error("Hermes run timed out.");
}

export async function runHermes(prompt: string): Promise<HermesRun> {
  if (!isHermesExecutionEnabled()) {
    throw new Error("Hermes execution is disabled in local demo mode. Unrestricted local CLI execution is blocked.");
  }
  return runViaApi(prompt);
}

export type GeminiDiscoveredModel = {
  id: string;
  name: string;
  displayName?: string;
  supportedGenerationMethods: string[];
};

const PREFERRED_GEMINI_FLASH_MODELS = [
  "gemini-3-flash-preview",
  "gemini-flash-lite-latest",
  "gemini-flash-latest",
  "gemini-3.5-flash",
  "gemini-2.5-flash",
];

export function selectPreferredGeminiModel(models: GeminiDiscoveredModel[]): string | undefined {
  const textCapable = models.filter(
    (m) =>
      m.supportedGenerationMethods.includes("generateContent") &&
      !/tts|image|nano-banana|lyria|transcribe|computer-use|robotics/i.test(m.id),
  );
  for (const preferred of PREFERRED_GEMINI_FLASH_MODELS) {
    const match = textCapable.find((m) => m.id === preferred);
    if (match) return match.id;
  }
  const flashMatch = textCapable.find((m) => /flash/i.test(m.id));
  return flashMatch?.id ?? textCapable[0]?.id;
}

export async function discoverGeminiModels(
  apiKey = process.env.GEMINI_API_KEY?.trim(),
): Promise<GeminiDiscoveredModel[]> {
  if (!apiKey) return [];
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
    headers: { "x-goog-api-key": apiKey },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`Model discovery failed with HTTP ${response.status}.`);
  }
  const payload = (await response.json()) as {
    models?: Array<{
      name?: string;
      displayName?: string;
      supportedGenerationMethods?: string[];
    }>;
  };
  return (payload.models ?? [])
    .filter((m) => typeof m.name === "string")
    .map((m) => ({
      name: m.name as string,
      id: (m.name as string).replace(/^models\//, ""),
      displayName: m.displayName,
      supportedGenerationMethods: Array.isArray(m.supportedGenerationMethods)
        ? m.supportedGenerationMethods
        : [],
    }));
}

export type ProviderTestStubMode =
  | "live"
  | "rate_limit_429"
  | "quota_exhausted_429"
  | "billing_restricted_429"
  | "recovered_supported";

export type GeminiEnvironmentDiagnostics = {
  apiKeyStatus: "Configured" | "Missing";
  runtimeKeyMatchesEnvFile: "Yes" | "No" | "Unknown";
  envStatusCode:
    | "KEY_PRESENT"
    | "KEY_MISSING"
    | "RUNTIME_KEY_MATCHES_ENV_FILE"
    | "RUNTIME_KEY_DIFFERS_FROM_ENV_FILE"
    | "MULTIPLE_KEY_SOURCES_FOUND"
    | "ENVIRONMENT_CONFIGURATION_OK";
  multipleKeySourcesFound: boolean;
  googleApiKeyUsedInstead: boolean;
  projectIdentity: "Unavailable";
  projectIdentityNote: "PROJECT IDENTITY COULD NOT BE VERIFIED PROGRAMMATICALLY";
};

export type ProviderDiagnosticSummary =
  | "KEY CONFIGURATION PROBLEM"
  | "PROJECT ACCESS RESTRICTED"
  | "QUOTA EXHAUSTED"
  | "TEMPORARY RATE LIMIT"
  | "PROVIDER UNAVAILABLE"
  | "GEMINI CONNECTION SUCCESSFUL"
  | "NOT VERIFIED";

export type ProviderDiagnostics = {
  provider: string;
  model: string;
  configured: boolean;
  authMethod: string;
  endpoint: string;
  lastStatusCode?: number;
  lastErrorCategory?: GeminiErrorCategory;
  lastMessage?: string;
  googleErrorStatus?: string;
  errorReason?: string;
  errorService?: string;
  errorMethod?: string;
  quotaMetric?: string;
  quotaId?: string;
  retryDelayText?: string;
  lastSuccessAt?: string;
  lastFailureAt?: string;
  retryAfter?: string;
  retryAttemptsUsed: number;
  manualRetryAvailable: boolean;
  stubMode: ProviderTestStubMode;
  modelDiscoveryStatus: "PASS" | "FAIL" | "NOT_RUN";
  generateContentPermission: "PASS" | "FAIL" | "NOT_RUN";
  diagnosticSummary: ProviderDiagnosticSummary;
  environment: GeminiEnvironmentDiagnostics;
};

const DIAG_KEY = Symbol.for("causalshield.gemini.diagnostics.v1");
const STUB_KEY = Symbol.for("causalshield.gemini.stub.v1");
const globalDiag = globalThis as typeof globalThis & {
  [DIAG_KEY]?: Omit<
    ProviderDiagnostics,
    | "provider"
    | "model"
    | "configured"
    | "authMethod"
    | "endpoint"
    | "manualRetryAvailable"
    | "stubMode"
    | "modelDiscoveryStatus"
    | "generateContentPermission"
    | "diagnosticSummary"
    | "environment"
  > & {
    modelDiscoveryStatus?: "PASS" | "FAIL" | "NOT_RUN";
    generateContentPermission?: "PASS" | "FAIL" | "NOT_RUN";
  };
  [STUB_KEY]?: { mode: ProviderTestStubMode; retryAfterMs?: number };
};

function parseEnvKeys(filePath: string): { geminiValues: string[]; googleValues: string[] } {
  if (!existsSync(filePath)) return { geminiValues: [], googleValues: [] };
  const lines = readFileSync(filePath, "utf8").split(/\r?\n/);
  const geminiValues: string[] = [];
  const googleValues: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key === "GEMINI_API_KEY" && val.trim().length > 0) geminiValues.push(val.trim());
    if (key === "GOOGLE_API_KEY" && val.trim().length > 0) googleValues.push(val.trim());
  }
  return { geminiValues, googleValues };
}

function sha256Internal(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function inspectGeminiEnvironment(): GeminiEnvironmentDiagnostics {
  const processGemini = process.env.GEMINI_API_KEY?.trim() || "";
  const runtimeGoogle = process.env.GOOGLE_API_KEY?.trim() || "";

  const cwd = process.cwd();
  const envLocal = parseEnvKeys(join(cwd, ".env.local"));
  const envDevLocal = parseEnvKeys(join(cwd, ".env.development.local"));
  const envDefault = parseEnvKeys(join(cwd, ".env"));

  const envLocalLast = envLocal.geminiValues.at(-1);
  const effectiveGemini =
    process.env.NODE_ENV !== "test" && envLocalLast ? envLocalLast : processGemini;

  const envFileSources = [envLocal, envDevLocal, envDefault].filter((s) => s.geminiValues.length > 0);
  const totalEnvDeclarations =
    envLocal.geminiValues.length + envDevLocal.geminiValues.length + envDefault.geminiValues.length;
  const googleApiKeyUsedInstead = !effectiveGemini && Boolean(runtimeGoogle);
  const processDiffersFromEnvLocal = Boolean(
    processGemini && envLocalLast && sha256Internal(processGemini) !== sha256Internal(envLocalLast),
  );
  const multipleKeySourcesFound =
    totalEnvDeclarations > 1 ||
    envFileSources.length > 1 ||
    processDiffersFromEnvLocal ||
    (Boolean(effectiveGemini) && Boolean(runtimeGoogle));

  if (!effectiveGemini) {
    return {
      apiKeyStatus: "Missing",
      runtimeKeyMatchesEnvFile: "Unknown",
      envStatusCode: "KEY_MISSING",
      multipleKeySourcesFound,
      googleApiKeyUsedInstead,
      projectIdentity: "Unavailable",
      projectIdentityNote: "PROJECT IDENTITY COULD NOT BE VERIFIED PROGRAMMATICALLY",
    };
  }

  let runtimeKeyMatchesEnvFile: "Yes" | "No" | "Unknown" = "Unknown";
  if (envLocalLast) {
    runtimeKeyMatchesEnvFile = sha256Internal(effectiveGemini) === sha256Internal(envLocalLast) ? "Yes" : "No";
  }

  const envStatusCode =
    runtimeKeyMatchesEnvFile === "No"
      ? "RUNTIME_KEY_DIFFERS_FROM_ENV_FILE"
      : multipleKeySourcesFound
        ? "MULTIPLE_KEY_SOURCES_FOUND"
        : runtimeKeyMatchesEnvFile === "Yes"
          ? "RUNTIME_KEY_MATCHES_ENV_FILE"
          : "ENVIRONMENT_CONFIGURATION_OK";

  return {
    apiKeyStatus: "Configured",
    runtimeKeyMatchesEnvFile,
    envStatusCode,
    multipleKeySourcesFound,
    googleApiKeyUsedInstead,
    projectIdentity: "Unavailable",
    projectIdentityNote: "PROJECT IDENTITY COULD NOT BE VERIFIED PROGRAMMATICALLY",
  };
}

function getDiagState() {
  if (!globalDiag[DIAG_KEY]) {
    globalDiag[DIAG_KEY] = { retryAttemptsUsed: 0 };
  }
  return globalDiag[DIAG_KEY];
}

export function setProviderTestStubMode(mode: ProviderTestStubMode, retryAfterSeconds = 4) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Test provider stub cannot be activated in production mode.");
  }
  globalDiag[STUB_KEY] = { mode, retryAfterMs: retryAfterSeconds * 1000 };
}

export function getProviderTestStubMode(): ProviderTestStubMode {
  if (process.env.NODE_ENV === "production") return "live";
  return globalDiag[STUB_KEY]?.mode ?? "live";
}

export function clearProviderDiagnostics() {
  globalDiag[DIAG_KEY] = { retryAttemptsUsed: 0 };
  if (globalDiag[STUB_KEY]) {
    globalDiag[STUB_KEY] = { mode: "live" };
  }
}

function deriveDiagnosticSummary(
  env: GeminiEnvironmentDiagnostics,
  state: NonNullable<(typeof globalDiag)[typeof DIAG_KEY]>,
): ProviderDiagnosticSummary {
  if (env.envStatusCode === "KEY_MISSING" || env.envStatusCode === "RUNTIME_KEY_DIFFERS_FROM_ENV_FILE") {
    return "KEY CONFIGURATION PROBLEM";
  }
  if (
    state.lastErrorCategory === "BILLING_RESTRICTED" ||
    state.lastErrorCategory === "PROJECT_RESTRICTED" ||
    state.lastErrorCategory === "AUTHENTICATION_FAILED"
  ) {
    return "PROJECT ACCESS RESTRICTED";
  }
  if (state.lastErrorCategory === "QUOTA_EXHAUSTED") {
    return "QUOTA EXHAUSTED";
  }
  if (state.lastErrorCategory === "RATE_LIMITED") {
    return "TEMPORARY RATE LIMIT";
  }
  if (
    state.lastErrorCategory === "PROVIDER_UNAVAILABLE" ||
    state.lastErrorCategory === "MODEL_NOT_AVAILABLE" ||
    state.lastErrorCategory === "TIMEOUT" ||
    state.lastErrorCategory === "HTTP_429_CAUSE_UNDETERMINED"
  ) {
    return "PROVIDER UNAVAILABLE";
  }
  if (state.generateContentPermission === "PASS") {
    return "GEMINI CONNECTION SUCCESSFUL";
  }
  return "NOT VERIFIED";
}

export function getProviderDiagnostics(): ProviderDiagnostics {
  const gemini = getGeminiConfig();
  const state = getDiagState();
  const environment = inspectGeminiEnvironment();
  const now = Date.now();
  const inCooldown = Boolean(state.retryAfter && Date.parse(state.retryAfter) > now);
  const blockedPermanently =
    state.lastErrorCategory === "QUOTA_EXHAUSTED" ||
    state.lastErrorCategory === "BILLING_RESTRICTED" ||
    state.lastErrorCategory === "PROJECT_RESTRICTED" ||
    state.lastErrorCategory === "HTTP_429_CAUSE_UNDETERMINED" ||
    state.lastErrorCategory === "AUTHENTICATION_FAILED" ||
    state.lastErrorCategory === "MODEL_NOT_AVAILABLE";

  const modelName = gemini?.model ?? "unconfigured";
  return {
    provider: "Google Gemini API",
    model: modelName,
    configured: Boolean(gemini),
    authMethod: "x-goog-api-key (Gemini Developer API REST)",
    endpoint: `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`,
    lastStatusCode: state.lastStatusCode,
    lastErrorCategory: state.lastErrorCategory,
    lastMessage: state.lastMessage,
    googleErrorStatus: state.googleErrorStatus,
    errorReason: state.errorReason,
    errorService: state.errorService,
    errorMethod: state.errorMethod,
    quotaMetric: state.quotaMetric,
    quotaId: state.quotaId,
    retryDelayText: state.retryDelayText,
    lastSuccessAt: state.lastSuccessAt,
    lastFailureAt: state.lastFailureAt,
    retryAfter: inCooldown ? state.retryAfter : undefined,
    retryAttemptsUsed: state.retryAttemptsUsed,
    manualRetryAvailable: Boolean(gemini) && !inCooldown && !blockedPermanently,
    stubMode: getProviderTestStubMode(),
    modelDiscoveryStatus: state.modelDiscoveryStatus ?? "NOT_RUN",
    generateContentPermission: state.generateContentPermission ?? "NOT_RUN",
    diagnosticSummary: deriveDiagnosticSummary(environment, state),
    environment,
  };
}

export function canRetryInvestigation(input: {
  investigation?: InvestigationResult;
  inFlight?: boolean;
}): RetryEligibility {
  if (input.inFlight) {
    return {
      allowed: false,
      code: "IN_FLIGHT",
      buttonLabel: "Investigating…",
      reason: "An investigation is already running for this incident.",
    };
  }

  if (input.investigation?.status === "SUPPORTED") {
    return {
      allowed: false,
      code: "ALREADY_SUPPORTED",
      buttonLabel: "Investigation Complete",
      reason: "A validated SUPPORTED diagnosis already exists for this incident.",
    };
  }

  const state = getDiagState();
  const stubMode = getProviderTestStubMode();
  const now = Date.now();
  const verifiedRecoveryAfterFailure = Boolean(
    state.lastSuccessAt &&
      (!input.investigation?.completedAt ||
        Date.parse(state.lastSuccessAt) > Date.parse(input.investigation.completedAt)),
  );

  const cooldownIso =
    state.retryAfter && Date.parse(state.retryAfter) > now
      ? state.retryAfter
      : stubMode !== "recovered_supported" &&
          !verifiedRecoveryAfterFailure &&
          input.investigation?.retryAfter &&
          Date.parse(input.investigation.retryAfter) > now
        ? input.investigation.retryAfter
        : undefined;

  if (cooldownIso) {
    return {
      allowed: false,
      code: "RATE_LIMITED_COOLDOWN",
      buttonLabel: "Cooldown…",
      reason:
        "Gemini is temporarily rate-limited. CausalShield will respect the retry time before allowing another investigation.",
      retryAfter: cooldownIso,
    };
  }

  const effectiveCategory: GeminiErrorCategory | undefined =
    state.lastErrorCategory ??
    (stubMode === "recovered_supported" || verifiedRecoveryAfterFailure
      ? undefined
      : input.investigation?.errorCategory);

  if (effectiveCategory === "BILLING_RESTRICTED") {
    return {
      allowed: false,
      code: "BILLING_RESTRICTED",
      buttonLabel: "Gemini Billing Restricted",
      reason:
        "Gemini API access is restricted by the configured Google project billing or quota settings. Resolve the restriction before retrying.",
    };
  }

  if (effectiveCategory === "QUOTA_EXHAUSTED") {
    return {
      allowed: false,
      code: "QUOTA_EXHAUSTED",
      buttonLabel: "Quota Exhausted",
      reason:
        "Gemini API quota has been exhausted. Check your Google AI Studio project quota or billing configuration before retrying.",
    };
  }

  if (effectiveCategory === "AUTHENTICATION_FAILED") {
    return {
      allowed: false,
      code: "AUTHENTICATION_FAILED",
      buttonLabel: "Auth Failed",
      reason: "Gemini authentication failed. Check the server-side API configuration.",
    };
  }

  if (effectiveCategory === "MODEL_NOT_AVAILABLE") {
    return {
      allowed: false,
      code: "MODEL_NOT_AVAILABLE",
      buttonLabel: "Model Unavailable",
      reason: "The configured Gemini model is currently unavailable.",
    };
  }

  if (effectiveCategory === "PROJECT_RESTRICTED") {
    return {
      allowed: false,
      code: "PROJECT_RESTRICTED",
      buttonLabel: "Project Restricted",
      reason: "Gemini API access is restricted for the configured Google project.",
    };
  }

  if (effectiveCategory === "HTTP_429_CAUSE_UNDETERMINED") {
    return {
      allowed: false,
      code: "HTTP_429_CAUSE_UNDETERMINED",
      buttonLabel: "Rate / Quota Restricted (429)",
      reason: "Gemini returned HTTP 429 without sufficient structured quota details to safely retry.",
    };
  }

  return {
    allowed: true,
    code: "ELIGIBLE",
    buttonLabel: input.investigation ? "Retry Investigation" : "Start Investigation",
    reason: input.investigation
      ? "Eligible to retry bounded investigation."
      : "Eligible to start bounded investigation.",
  };
}

export type InvestigationModelResponse =
  | {
      ok: true;
      provider: string;
      model: string;
      elapsedMs: number;
      rawText: string;
      finishReason?: string;
      isTestFixture?: boolean;
    }
  | {
      ok: false;
      code: "MODEL_UNAVAILABLE" | "RATE_LIMITED" | "QUOTA_EXHAUSTED" | "TIMEOUT" | "INVALID_MODEL_RESPONSE";
      errorCategory?: GeminiErrorCategory;
      provider: string;
      model: string;
      elapsedMs: number;
      error: string;
      httpStatus?: number;
      attempts?: number;
      retryAfter?: string;
      isTestFixture?: boolean;
    };

function getGeminiConfig(): { apiKey: string; model: string } | undefined {
  let apiKey = process.env.GEMINI_API_KEY?.trim();
  if (process.env.NODE_ENV !== "test") {
    const envLocal = parseEnvKeys(join(process.cwd(), ".env.local"));
    const envLocalKey = envLocal.geminiValues.at(-1);
    if (envLocalKey) {
      apiKey = envLocalKey;
    }
  }
  if (!apiKey) return undefined;
  const model = process.env.CAUSALSHIELD_AI_MODEL?.trim() || "gemini-3-flash-preview";
  return { apiKey, model };
}

function parseRetryAfterMs(headerValue: string | null, bodyText?: string): number | undefined {
  if (headerValue) {
    const seconds = Number(headerValue);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, 120_000);
    }
    const dateMs = Date.parse(headerValue);
    if (Number.isFinite(dateMs)) {
      return Math.min(Math.max(0, dateMs - Date.now()), 120_000);
    }
  }
  if (bodyText) {
    const delayMatch = bodyText.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i);
    if (delayMatch) {
      return Math.min(Math.ceil(Number(delayMatch[1]) * 1000), 120_000);
    }
  }
  return undefined;
}

export function classifyGeminiHttpError(
  status: number,
  bodyText: string,
  retryAfterHeader: string | null,
): {
  category: GeminiErrorCategory;
  code: "MODEL_UNAVAILABLE" | "RATE_LIMITED" | "QUOTA_EXHAUSTED" | "INVALID_MODEL_RESPONSE";
  message: string;
  retryable: boolean;
  retryDelayMs?: number;
  googleErrorStatus?: string;
  errorReason?: string;
  errorService?: string;
  errorMethod?: string;
  quotaMetric?: string;
  quotaId?: string;
  retryDelayText?: string;
} {
  let parsedError: {
    status?: string;
    message?: string;
    details?: Array<{
      "@type"?: string;
      reason?: string;
      metadata?: {
        service?: string;
        method?: string;
        methodName?: string;
      };
      retryDelay?: string;
      violations?: Array<{
        quotaMetric?: string;
        quotaId?: string;
        quotaValue?: string;
        description?: string;
      }>;
    }>;
  } = {};

  try {
    const json = JSON.parse(bodyText) as { error?: typeof parsedError };
    if (json && typeof json === "object" && json.error) {
      parsedError = json.error;
    }
  } catch {
    // Non-JSON error body
  }

  const googleErrorStatus = parsedError.status;
  const googleMessage = parsedError.message ?? bodyText;
  const lower = googleMessage.toLowerCase();
  const retryDelayMs = parseRetryAfterMs(retryAfterHeader, bodyText);

  const quotaFailure = parsedError.details?.find((d) => d["@type"]?.includes("QuotaFailure"));
  const firstViolation = quotaFailure?.violations?.[0];
  const quotaMetric = firstViolation?.quotaMetric;
  const quotaId = firstViolation?.quotaId;
  const quotaValue = firstViolation?.quotaValue;
  const retryInfo = parsedError.details?.find((d) => d["@type"]?.includes("RetryInfo"));
  const retryDelayText = retryInfo?.retryDelay;
  const errorInfo = parsedError.details?.find((d) => d["@type"]?.includes("ErrorInfo"));
  const errorInfoReason = errorInfo?.reason;
  const errorService = errorInfo?.metadata?.service;
  const errorMethod = errorInfo?.metadata?.methodName ?? errorInfo?.metadata?.method;

  if (status === 400) {
    return {
      category: "INVALID_MODEL_RESPONSE",
      code: "INVALID_MODEL_RESPONSE",
      message: "Gemini request or parameter error (HTTP 400).",
      retryable: false,
      googleErrorStatus,
    };
  }

  if (status === 401 || status === 403) {
    if (
      errorInfoReason === "BILLING_DISABLED" ||
      /billing\s*(account|disabled|not\s*enabled|suspended)/i.test(lower)
    ) {
      return {
        category: "BILLING_RESTRICTED",
        code: "MODEL_UNAVAILABLE",
        message: "Gemini API access is restricted by the current project billing or quota configuration.",
        retryable: false,
        googleErrorStatus,
      };
    }
    if (
      status === 403 &&
      !/api\s*key/i.test(lower) &&
      /project|permission|disabled|restricted|not\s*available/i.test(lower)
    ) {
      return {
        category: "PROJECT_RESTRICTED",
        code: "MODEL_UNAVAILABLE",
        message: "Gemini API access is restricted for the configured Google project.",
        retryable: false,
        googleErrorStatus,
      };
    }
    return {
      category: "AUTHENTICATION_FAILED",
      code: "MODEL_UNAVAILABLE",
      message:
        errorInfoReason === "ACCESS_TOKEN_TYPE_UNSUPPORTED"
          ? "Gemini authentication failed (UNAUTHENTICATED / ACCESS_TOKEN_TYPE_UNSUPPORTED). Verify that the key in GEMINI_API_KEY is active in Google AI Studio, associated with a valid Google Cloud project, and permitted for Generative Language API (generativelanguage.googleapis.com) via x-goog-api-key."
          : "Gemini authentication failed. Check the server-side API configuration.",
      retryable: false,
      googleErrorStatus,
      errorReason: errorInfoReason,
      errorService,
      errorMethod,
    };
  }

  if (status === 404) {
    return {
      category: "MODEL_NOT_AVAILABLE",
      code: "MODEL_UNAVAILABLE",
      message: "The configured Gemini model is currently unavailable.",
      retryable: false,
      googleErrorStatus,
    };
  }

  if (status === 429) {
    const isExplicitBillingRestriction =
      errorInfoReason === "BILLING_DISABLED" ||
      /billing\s*(account|disabled|suspended|not\s*enabled)|spend\s*cap|prepaid\s*credit/i.test(lower);

    if (isExplicitBillingRestriction) {
      return {
        category: "BILLING_RESTRICTED",
        code: "MODEL_UNAVAILABLE",
        message: "Gemini API access is restricted by the current project billing or quota configuration.",
        retryable: false,
        googleErrorStatus,
        quotaMetric,
        quotaId,
        retryDelayText,
      };
    }

    const quotaIdLower = (quotaId ?? "").toLowerCase();
    const quotaMetricLower = (quotaMetric ?? "").toLowerCase();
    const isDailyOrHardQuota =
      /limit:\s*0|per\s*day|daily|requestsperday|free_tier_requests/i.test(
        `${lower} ${quotaIdLower} ${quotaMetricLower}`,
      ) ||
      quotaValue === "0" ||
      (/quota/i.test(lower) && !/rate\s*limit|per\s*minute|rpm|tpm/i.test(`${lower} ${quotaIdLower}`) && retryDelayMs === undefined);

    if (isDailyOrHardQuota) {
      const limitNote = quotaValue ? ` (limit: ${quotaValue}${quotaId ? `, ${quotaId}` : ""})` : "";
      const delayNote = retryDelayText ? ` Retry delay reported by Google: ${retryDelayText}.` : "";
      return {
        category: "QUOTA_EXHAUSTED",
        code: "QUOTA_EXHAUSTED",
        message: `Gemini API quota has been exhausted${limitNote}.${delayNote} Check your Google AI Studio project quota or billing configuration before retrying.`,
        retryable: false,
        googleErrorStatus,
        quotaMetric,
        quotaId,
        retryDelayText,
      };
    }

    const isTemporaryRateLimit =
      /rate\s*limit|per\s*minute|rpm|tpm|perminute/i.test(`${lower} ${quotaIdLower} ${quotaMetricLower}`) ||
      retryDelayMs !== undefined ||
      retryAfterHeader !== null;

    if (isTemporaryRateLimit) {
      return {
        category: "RATE_LIMITED",
        code: "RATE_LIMITED",
        message:
          "Gemini is temporarily rate-limited. CausalShield will respect the retry time before allowing another investigation.",
        retryable: true,
        retryDelayMs: retryDelayMs ?? 4_000,
        googleErrorStatus,
        quotaMetric,
        quotaId,
        retryDelayText,
      };
    }

    return {
      category: "HTTP_429_CAUSE_UNDETERMINED",
      code: "MODEL_UNAVAILABLE",
      message:
        "Gemini returned HTTP 429 without structured quota metric, rate-limit, or retry-delay details.",
      retryable: false,
      googleErrorStatus,
      quotaMetric,
      quotaId,
      retryDelayText,
    };
  }

  if (status === 500 || status === 503) {
    return {
      category: "PROVIDER_UNAVAILABLE",
      code: "MODEL_UNAVAILABLE",
      message: `The configured Gemini model is currently unavailable (HTTP ${status}).`,
      retryable: true,
      retryDelayMs: retryDelayMs ?? 2_000,
      googleErrorStatus,
    };
  }

  return {
    category: "INVALID_MODEL_RESPONSE",
    code: "INVALID_MODEL_RESPONSE",
    message: `Model provider returned HTTP ${status}.`,
    retryable: false,
    googleErrorStatus,
  };
}

export const MAX_PROVIDER_RESPONSE_BYTES = 262_144; // 256 KiB hard response cap (ported from Member A)

/**
 * Reads an AI provider HTTP response strictly bounded to `maxBytes`.
 * Cancels the stream immediately if cumulative bytes exceed `maxBytes`.
 */
export async function readBoundedProviderText(
  response: Response,
  maxBytes = MAX_PROVIDER_RESPONSE_BYTES,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const headerLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(headerLength) && headerLength > maxBytes) {
    await response.body?.cancel().catch(() => undefined);
    return {
      ok: false,
      error: `AI provider response exceeded ${maxBytes} bytes limit (content-length=${headerLength}).`,
    };
  }

  if (!response.body) {
    const text = await response.text();
    if (Buffer.byteLength(text, "utf8") > maxBytes) {
      return {
        ok: false,
        error: `AI provider response exceeded ${maxBytes} bytes limit.`,
      };
    }
    return { ok: true, text };
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => undefined);
          return {
            ok: false,
            error: `AI provider response stream exceeded ${maxBytes} bytes limit.`,
          };
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }

  const merged = Buffer.concat(
    chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)),
  );
  return { ok: true, text: merged.toString("utf8") };
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
  return fenced ? fenced[1]!.trim() : trimmed;
}

export async function invokeInvestigationModel(input: {
  systemPrompt: string;
  userPrompt: string;
  timeoutMs?: number;
  totalDeadlineMs?: number;
  maxRetries?: number;
}): Promise<InvestigationModelResponse> {
  const startedAt = Date.now();
  const perRequestTimeoutMs = input.timeoutMs ?? 45_000;
  const totalDeadlineMs = input.totalDeadlineMs ?? 90_000;
  const maxRetries = Math.min(Math.max(0, input.maxRetries ?? 2), 2);
  const gemini = getGeminiConfig();
  const diag = getDiagState();

  // Enforce active cooldown on server before making any provider call
  if (diag.retryAfter && Date.parse(diag.retryAfter) > Date.now()) {
    return {
      ok: false,
      code: "RATE_LIMITED",
      errorCategory: "RATE_LIMITED",
      provider: "gemini-api",
      model: gemini?.model ?? "unconfigured",
      elapsedMs: Date.now() - startedAt,
      error: "Gemini is temporarily rate-limited. CausalShield will respect the retry time before allowing another investigation.",
      retryAfter: diag.retryAfter,
    };
  }

  // Isolated dev/test-only stub (impossible in production)
  const stubMode = getProviderTestStubMode();
  if (stubMode !== "live") {
    if (stubMode === "rate_limit_429") {
      const delayMs = globalDiag[STUB_KEY]?.retryAfterMs ?? 4_000;
      const retryAfter = new Date(Date.now() + delayMs).toISOString();
      diag.lastStatusCode = 429;
      diag.lastErrorCategory = "RATE_LIMITED";
      diag.lastMessage = "TEST FIXTURE — NOT A LIVE GOOGLE RESPONSE: Gemini is temporarily rate-limited. CausalShield will respect the retry time before allowing another investigation.";
      diag.lastFailureAt = new Date().toISOString();
      diag.retryAfter = retryAfter;
      diag.retryAttemptsUsed = 0;
      return {
        ok: false,
        code: "RATE_LIMITED",
        errorCategory: "RATE_LIMITED",
        provider: "test-fixture",
        model: gemini?.model ?? "gemini-3-flash-preview",
        elapsedMs: 12,
        httpStatus: 429,
        attempts: 1,
        retryAfter,
        isTestFixture: true,
        error: diag.lastMessage,
      };
    }
    if (stubMode === "quota_exhausted_429") {
      diag.lastStatusCode = 429;
      diag.lastErrorCategory = "QUOTA_EXHAUSTED";
      diag.lastMessage = "TEST FIXTURE — NOT A LIVE GOOGLE RESPONSE: Gemini API quota has been exhausted. Check your Google AI Studio project quota or billing configuration before retrying.";
      diag.lastFailureAt = new Date().toISOString();
      diag.retryAfter = undefined;
      diag.retryAttemptsUsed = 0;
      return {
        ok: false,
        code: "QUOTA_EXHAUSTED",
        errorCategory: "QUOTA_EXHAUSTED",
        provider: "test-fixture",
        model: gemini?.model ?? "gemini-3-flash-preview",
        elapsedMs: 10,
        httpStatus: 429,
        attempts: 1,
        isTestFixture: true,
        error: diag.lastMessage,
      };
    }
    if (stubMode === "billing_restricted_429") {
      diag.lastStatusCode = 429;
      diag.lastErrorCategory = "BILLING_RESTRICTED";
      diag.lastMessage =
        "TEST FIXTURE — NOT A LIVE GOOGLE RESPONSE: Gemini API access is restricted by the current project billing or quota configuration.";
      diag.lastFailureAt = new Date().toISOString();
      diag.retryAfter = undefined;
      diag.retryAttemptsUsed = 0;
      return {
        ok: false,
        code: "MODEL_UNAVAILABLE",
        errorCategory: "BILLING_RESTRICTED",
        provider: "test-fixture",
        model: gemini?.model ?? "gemini-3-flash-preview",
        elapsedMs: 10,
        httpStatus: 429,
        attempts: 1,
        isTestFixture: true,
        error: diag.lastMessage,
      };
    }
    if (stubMode === "recovered_supported") {
      diag.lastStatusCode = 200;
      diag.lastErrorCategory = undefined;
      diag.lastMessage = "TEST FIXTURE — NOT A LIVE GOOGLE RESPONSE: Investigation completed.";
      diag.lastSuccessAt = new Date().toISOString();
      diag.retryAfter = undefined;
      diag.retryAttemptsUsed = 0;
      return {
        ok: true,
        provider: "test-fixture",
        model: gemini?.model ?? "gemini-3-flash-preview",
        elapsedMs: 18,
        finishReason: "STOP",
        isTestFixture: true,
        rawText: JSON.stringify({
          action: "FINAL_DIAGNOSIS",
          status: "SUPPORTED",
          summary: "TEST FIXTURE — NOT A LIVE GOOGLE RESPONSE: Checkout code expects PAYMENTS_API_URL while active config provides PAYMENT_API_URL.",
          hypotheses: [
            {
              hypothesisId: "HYP-1",
              title: "Configuration Key Mismatch (Test Fixture)",
              explanation: "EVD-CONFIG-STATE shows PAYMENT_API_URL instead of PAYMENTS_API_URL.",
              supportingSourceIds: ["EVD-CUSTOMER-EVENT", "EVD-CONFIG-STATE"],
              contradictingSourceIds: [],
              uncertainty: "LOW",
              suggestedNextStep: "Rename PAYMENT_API_URL to PAYMENTS_API_URL in disposable preview config.",
            },
          ],
          usedSourceIds: ["EVD-CUSTOMER-EVENT", "EVD-CONFIG-STATE"],
        }),
      };
    }
  }

  if (!gemini) {
    diag.lastErrorCategory = "MODEL_NOT_AVAILABLE";
    diag.lastMessage = "No AI model provider is configured on the server (set GEMINI_API_KEY).";
    diag.lastFailureAt = new Date().toISOString();
    return {
      ok: false,
      code: "MODEL_UNAVAILABLE",
      errorCategory: "MODEL_NOT_AVAILABLE",
      provider: "none",
      model: "unconfigured",
      elapsedMs: Date.now() - startedAt,
      error: diag.lastMessage,
    };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(gemini.model)}:generateContent`;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const remainingTotalMs = totalDeadlineMs - (Date.now() - startedAt);
    if (remainingTotalMs <= 500) {
      diag.lastErrorCategory = "TIMEOUT";
      diag.lastMessage = `Investigation deadline of ${totalDeadlineMs}ms exceeded.`;
      diag.lastFailureAt = new Date().toISOString();
      diag.retryAttemptsUsed = attempt;
      return {
        ok: false,
        code: "TIMEOUT",
        errorCategory: "TIMEOUT",
        provider: "gemini-api",
        model: gemini.model,
        elapsedMs: Date.now() - startedAt,
        error: diag.lastMessage,
        attempts: attempt,
      };
    }

    const requestTimeout = Math.min(perRequestTimeoutMs, remainingTotalMs);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": gemini.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: input.systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: input.userPrompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
            maxOutputTokens: 2048,
          },
        }),
        signal: AbortSignal.timeout(requestTimeout),
      });

      const elapsedMs = Date.now() - startedAt;

      if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        const classified = classifyGeminiHttpError(
          response.status,
          errorText,
          response.headers.get("retry-after"),
        );

        diag.lastStatusCode = response.status;
        diag.lastErrorCategory = classified.category;
        diag.lastMessage = classified.message;
        diag.googleErrorStatus = classified.googleErrorStatus;
        diag.errorReason = classified.errorReason;
        diag.errorService = classified.errorService;
        diag.errorMethod = classified.errorMethod;
        diag.quotaMetric = classified.quotaMetric;
        diag.quotaId = classified.quotaId;
        diag.retryDelayText = classified.retryDelayText;
        diag.generateContentPermission = "FAIL";
        diag.lastFailureAt = new Date().toISOString();
        diag.retryAttemptsUsed = attempt;

        if (classified.retryable && attempt < maxRetries) {
          const jitterMs = Math.floor(Math.random() * 200);
          const backoffMs = classified.retryDelayMs ?? 1000 * 2 ** attempt + jitterMs;
          const remainingForRetry = totalDeadlineMs - (Date.now() - startedAt) - 500;

          // If Google requests a retry delay longer than our safe wait threshold, stop and expose cooldown!
          if (backoffMs > 8_000 || backoffMs >= remainingForRetry) {
            const retryAfter = new Date(Date.now() + backoffMs).toISOString();
            diag.retryAfter = retryAfter;
            return {
              ok: false,
              code: classified.code,
              errorCategory: classified.category,
              provider: "gemini-api",
              model: gemini.model,
              elapsedMs,
              httpStatus: response.status,
              attempts: attempt + 1,
              retryAfter,
              error: classified.message,
            };
          }

          if (backoffMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, backoffMs));
          }
          continue;
        }

        const retryAfter =
          classified.category === "RATE_LIMITED" && classified.retryDelayMs
            ? new Date(Date.now() + classified.retryDelayMs).toISOString()
            : undefined;
        diag.retryAfter = retryAfter;

        return {
          ok: false,
          code: classified.code,
          errorCategory: classified.category,
          provider: "gemini-api",
          model: gemini.model,
          elapsedMs,
          httpStatus: response.status,
          attempts: attempt + 1,
          ...(retryAfter ? { retryAfter } : {}),
          error: classified.message,
        };
      }

      const boundedBody = await readBoundedProviderText(response, MAX_PROVIDER_RESPONSE_BYTES);
      if (!boundedBody.ok) {
        diag.lastStatusCode = 200;
        diag.lastErrorCategory = "INVALID_MODEL_RESPONSE";
        diag.lastMessage = boundedBody.error;
        diag.lastFailureAt = new Date().toISOString();
        return {
          ok: false,
          code: "INVALID_MODEL_RESPONSE",
          errorCategory: "INVALID_MODEL_RESPONSE",
          provider: "gemini-api",
          model: gemini.model,
          elapsedMs,
          attempts: attempt + 1,
          error: boundedBody.error,
        };
      }

      const payload = JSON.parse(boundedBody.text) as {
        candidates?: Array<{
          finishReason?: string;
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        }>;
      };
      const candidate = payload.candidates?.[0];
      const text = candidate?.content?.parts
        ?.filter((part) => !part.thought && typeof part.text === "string")
        .map((part) => part.text ?? "")
        .join("")
        .trim();

      if (!text) {
        diag.lastStatusCode = 200;
        diag.lastErrorCategory = "INVALID_MODEL_RESPONSE";
        diag.lastMessage = "Model provider returned an empty response.";
        diag.lastFailureAt = new Date().toISOString();
        return {
          ok: false,
          code: "INVALID_MODEL_RESPONSE",
          errorCategory: "INVALID_MODEL_RESPONSE",
          provider: "gemini-api",
          model: gemini.model,
          elapsedMs,
          attempts: attempt + 1,
          error: diag.lastMessage,
        };
      }

      diag.lastStatusCode = 200;
      diag.lastErrorCategory = undefined;
      diag.lastMessage = "OK";
      diag.googleErrorStatus = undefined;
      diag.errorReason = undefined;
      diag.errorService = undefined;
      diag.errorMethod = undefined;
      diag.quotaMetric = undefined;
      diag.quotaId = undefined;
      diag.retryDelayText = undefined;
      diag.generateContentPermission = "PASS";
      diag.lastSuccessAt = new Date().toISOString();
      diag.retryAfter = undefined;
      diag.retryAttemptsUsed = attempt;

      return {
        ok: true,
        provider: "gemini-api",
        model: gemini.model,
        elapsedMs,
        rawText: stripJsonFences(text),
        finishReason: candidate?.finishReason,
      };
    } catch (error) {
      const elapsedMs = Date.now() - startedAt;
      const isTimeout =
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError" || /timeout/i.test(error.message));

      if (attempt < maxRetries) {
        const backoffMs = 1000 * 2 ** attempt + Math.floor(Math.random() * 200);
        const waitMs = Math.min(backoffMs, Math.max(0, totalDeadlineMs - elapsedMs - 500));
        if (waitMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, waitMs));
        }
        continue;
      }

      diag.lastErrorCategory = isTimeout ? "TIMEOUT" : "PROVIDER_UNAVAILABLE";
      diag.lastMessage = isTimeout
        ? `Model provider request timed out after ${requestTimeout}ms.`
        : "Network failure while contacting model provider.";
      diag.lastFailureAt = new Date().toISOString();
      diag.retryAttemptsUsed = attempt;

      return {
        ok: false,
        code: isTimeout ? "TIMEOUT" : "MODEL_UNAVAILABLE",
        errorCategory: diag.lastErrorCategory,
        provider: "gemini-api",
        model: gemini.model,
        elapsedMs: Date.now() - startedAt,
        attempts: attempt + 1,
        error: diag.lastMessage,
      };
    }
  }

  return {
    ok: false,
    code: "MODEL_UNAVAILABLE",
    errorCategory: "PROVIDER_UNAVAILABLE",
    provider: "gemini-api",
    model: gemini.model,
    elapsedMs: Date.now() - startedAt,
    error: "Model provider failed after maximum retries.",
  };
}

export function aiProviderHealth() {
  const gemini = getGeminiConfig();
  const diagnostics = getProviderDiagnostics();
  if (gemini) {
    return {
      available: diagnostics.manualRetryAvailable,
      mode: "gemini-api" as const,
      configured: true,
      model: gemini.model,
      diagnostics,
    };
  }
  return {
    available: false,
    mode: "disabled" as const,
    configured: false,
    reason: "No AI model provider configured on the server.",
    diagnostics,
  };
}

export async function verifyGeminiProviderRecovery(): Promise<{
  ok: boolean;
  recovered: boolean;
  message: string;
  diagnostics: ProviderDiagnostics;
}> {
  if (getProviderTestStubMode() !== "live") {
    return {
      ok: false,
      recovered: false,
      message: "Cannot verify live provider recovery while a test fixture stub is active.",
      diagnostics: getProviderDiagnostics(),
    };
  }

  const gemini = getGeminiConfig();
  const diag = getDiagState();
  if (!gemini) {
    diag.lastErrorCategory = "MODEL_NOT_AVAILABLE";
    diag.lastMessage = "No AI model provider is configured on the server (set GEMINI_API_KEY).";
    diag.lastFailureAt = new Date().toISOString();
    return {
      ok: false,
      recovered: false,
      message: diag.lastMessage,
      diagnostics: getProviderDiagnostics(),
    };
  }

  try {
    // 1. Test model discovery separately
    const discoveryRes = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
      headers: { "x-goog-api-key": gemini.apiKey },
      signal: AbortSignal.timeout(10_000),
    });
    if (!discoveryRes.ok) {
      const bodyText = await discoveryRes.text().catch(() => "");
      const classified = classifyGeminiHttpError(
        discoveryRes.status,
        bodyText,
        discoveryRes.headers.get("retry-after"),
      );
      diag.modelDiscoveryStatus = "FAIL";
      diag.generateContentPermission = "FAIL";
      diag.lastStatusCode = discoveryRes.status;
      diag.lastErrorCategory = classified.category;
      diag.lastMessage = classified.message;
      diag.googleErrorStatus = classified.googleErrorStatus;
      diag.errorReason = classified.errorReason;
      diag.errorService = classified.errorService;
      diag.errorMethod = classified.errorMethod;
      diag.lastFailureAt = new Date().toISOString();
      return {
        ok: false,
        recovered: false,
        message: classified.message,
        diagnostics: getProviderDiagnostics(),
      };
    }

    const discoveryJson = (await discoveryRes.json().catch(() => ({}))) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };
    if (Array.isArray(discoveryJson.models)) {
      const target = discoveryJson.models.find(
        (m) => m.name === `models/${gemini.model}` || m.name === gemini.model,
      );
      const supportsGen = Boolean(target?.supportedGenerationMethods?.includes("generateContent"));
      diag.modelDiscoveryStatus = target && supportsGen ? "PASS" : "FAIL";
      if (!target || !supportsGen) {
        diag.generateContentPermission = "FAIL";
        diag.lastStatusCode = 404;
        diag.lastErrorCategory = "MODEL_NOT_AVAILABLE";
        diag.lastMessage = `Configured model '${gemini.model}' was not found with generateContent support.`;
        diag.lastFailureAt = new Date().toISOString();
        return {
          ok: false,
          recovered: false,
          message: diag.lastMessage,
          diagnostics: getProviderDiagnostics(),
        };
      }
    } else {
      diag.modelDiscoveryStatus = "PASS";
    }

    // 2. Test actual generateContent permission with one minimal request
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(gemini.model)}:generateContent`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": gemini.apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: "Return only JSON: {\"connected\":true}" }] }],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 256,
          responseMimeType: "application/json",
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      const bodyText = await response.text().catch(() => "");
      const classified = classifyGeminiHttpError(
        response.status,
        bodyText,
        response.headers.get("retry-after"),
      );
      diag.generateContentPermission = "FAIL";
      diag.lastStatusCode = response.status;
      diag.lastErrorCategory = classified.category;
      diag.lastMessage = classified.message;
      diag.googleErrorStatus = classified.googleErrorStatus;
      diag.quotaMetric = classified.quotaMetric;
      diag.quotaId = classified.quotaId;
      diag.retryDelayText = classified.retryDelayText;
      diag.lastFailureAt = new Date().toISOString();
      if (classified.category === "RATE_LIMITED" && classified.retryDelayMs) {
        diag.retryAfter = new Date(Date.now() + classified.retryDelayMs).toISOString();
      }
      return {
        ok: false,
        recovered: false,
        message: classified.message,
        diagnostics: getProviderDiagnostics(),
      };
    }

    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
    };
    const rawText =
      payload.candidates?.[0]?.content?.parts
        ?.filter((part) => !part.thought && typeof part.text === "string")
        .map((part) => part.text ?? "")
        .join("") ?? "";
    if (!rawText.trim()) {
      diag.generateContentPermission = "FAIL";
      diag.lastStatusCode = 200;
      diag.lastErrorCategory = "INVALID_MODEL_RESPONSE";
      diag.lastMessage = "Gemini health check returned empty output.";
      diag.lastFailureAt = new Date().toISOString();
      return {
        ok: false,
        recovered: false,
        message: diag.lastMessage,
        diagnostics: getProviderDiagnostics(),
      };
    }

    // Preserve diag.lastFailureAt so previous failure stays in diagnostics history.
    diag.generateContentPermission = "PASS";
    diag.lastStatusCode = 200;
    diag.lastErrorCategory = undefined;
    diag.lastMessage = "Gemini provider availability verified.";
    diag.googleErrorStatus = undefined;
    diag.quotaMetric = undefined;
    diag.quotaId = undefined;
    diag.retryDelayText = undefined;
    diag.lastSuccessAt = new Date().toISOString();
    diag.retryAfter = undefined;
    diag.retryAttemptsUsed = 0;
    return {
      ok: true,
      recovered: true,
      message: "Gemini provider availability verified. You may now start an investigation manually.",
      diagnostics: getProviderDiagnostics(),
    };
  } catch (err) {
    const isTimeout = err instanceof Error && /timeout|abort/i.test(err.name + err.message);
    diag.lastErrorCategory = isTimeout ? "TIMEOUT" : "PROVIDER_UNAVAILABLE";
    diag.lastMessage = isTimeout
      ? "Provider recovery check timed out."
      : "Network failure during provider recovery check.";
    diag.lastFailureAt = new Date().toISOString();
    return {
      ok: false,
      recovered: false,
      message: diag.lastMessage,
      diagnostics: getProviderDiagnostics(),
    };
  }
}

export async function hermesHealth() {
  try {
    const config = getApiConfig();
    if (config) {
      const response = await fetch(`${config.base}/health`, { headers: config.headers });
      return {
        available: response.ok,
        mode: "runs-api" as const,
        configured: true,
        aiProvider: aiProviderHealth(),
      };
    }
  } catch {
    return {
      available: false,
      mode: "runs-api" as const,
      configured: true,
      aiProvider: aiProviderHealth(),
    };
  }
  return {
    available: false,
    mode: "disabled" as const,
    configured: false,
    reason: "Model not configured (local CLI execution is disabled).",
    aiProvider: aiProviderHealth(),
  };
}

export async function hermesCapabilities() {
  const config = getApiConfig();
  if (config) {
    const response = await fetch(`${config.base}/v1/capabilities`, { headers: config.headers });
    if (!response.ok) throw new Error(`Hermes capabilities failed: ${response.status}`);
    return response.json();
  }
  return {
    mode: "disabled",
    available: false,
    tools: [],
    note: "Hermes execution is disabled in local demo mode. Bounded CausalShield Investigator will be enabled in a later phase.",
  };
}

export async function hermesRunEvents(runId: string) {
  const config = getApiConfig();
  if (!config) {
    return { events: [], disabled: true, note: "Hermes Runs API is disabled in local demo mode." };
  }
  const response = await fetch(`${config.base}/v1/runs/${runId}/events`, { headers: config.headers });
  if (!response.ok) throw new Error(`Hermes events failed: ${response.status}`);
  return response.json();
}

export async function stopHermesRun(runId: string) {
  const config = getApiConfig();
  if (!config) {
    return { stopped: false, disabled: true, note: "Hermes Runs API is disabled in local demo mode." };
  }
  const response = await fetch(`${config.base}/v1/runs/${runId}/stop`, { method: "POST", headers: config.headers });
  if (!response.ok) throw new Error(`Hermes stop failed: ${response.status}`);
  return response.json();
}
