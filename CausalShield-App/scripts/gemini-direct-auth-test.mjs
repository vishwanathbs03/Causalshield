#!/usr/bin/env node
/**
 * Independent Gemini Developer API authentication diagnostic script.
 * Reads GEMINI_API_KEY from process.env and sends it only via x-goog-api-key.
 * Never prints the API key, prefix, suffix, or hash.
 */

const apiKey = (process.env.GEMINI_API_KEY || "").trim();
const configuredModel = (process.env.CAUSALSHIELD_AI_MODEL || "gemini-3-flash-preview").trim();

if (!apiKey) {
  console.log(JSON.stringify({ status: "KEY_MISSING", ok: false }, null, 2));
  process.exit(1);
}

function sanitizeGoogleError(status, bodyText) {
  try {
    const parsed = JSON.parse(bodyText);
    const err = parsed?.error ?? {};
    const details = Array.isArray(err.details) ? err.details : [];
    const errorInfo = details.find((d) => String(d?.["@type"] || "").includes("ErrorInfo"));
    const quotaFailure = details.find((d) => String(d?.["@type"] || "").includes("QuotaFailure"));
    const retryInfo = details.find((d) => String(d?.["@type"] || "").includes("RetryInfo"));
    return {
      httpStatus: status,
      errorCode: err.code ?? status,
      errorStatus: err.status ?? null,
      errorMessage: err.message ?? null,
      reason: errorInfo?.reason ?? null,
      service: errorInfo?.metadata?.service ?? null,
      method: errorInfo?.metadata?.methodName ?? errorInfo?.metadata?.method ?? null,
      quotaFailure: quotaFailure?.violations ?? null,
      retryDelay: retryInfo?.retryDelay ?? null,
    };
  } catch {
    return { httpStatus: status, rawError: "Non-JSON error response" };
  }
}

async function main() {
  const discoveryStart = Date.now();
  let discoveryRes;
  try {
    discoveryRes = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models?pageSize=2",
      {
        method: "GET",
        headers: { "x-goog-api-key": apiKey },
        signal: AbortSignal.timeout(15_000),
      },
    );
  } catch (err) {
    console.log(
      JSON.stringify(
        {
          ok: false,
          stage: "model_discovery",
          networkError: err instanceof Error ? err.message : "Network error",
          elapsedMs: Date.now() - discoveryStart,
        },
        null,
        2,
      ),
    );
    process.exit(1);
  }

  const discoveryElapsedMs = Date.now() - discoveryStart;
  const discoveryText = await discoveryRes.text();

  if (!discoveryRes.ok) {
    console.log(
      JSON.stringify(
        {
          ok: false,
          timestampUtc: new Date().toISOString(),
          stage: "model_discovery",
          authMethod: "x-goog-api-key",
          elapsedMs: discoveryElapsedMs,
          error: sanitizeGoogleError(discoveryRes.status, discoveryText),
        },
        null,
        2,
      ),
    );
    process.exit(1);
  }

  const discoveryJson = JSON.parse(discoveryText);
  const models = Array.isArray(discoveryJson.models) ? discoveryJson.models : [];
  const genCapable = models.filter(
    (m) =>
      Array.isArray(m.supportedGenerationMethods) &&
      m.supportedGenerationMethods.includes("generateContent"),
  );
  const selectedModel =
    genCapable.find((m) => m.name === `models/${configuredModel}`)?.name?.replace(/^models\//, "") ??
    genCapable[0]?.name?.replace(/^models\//, "") ??
    configuredModel;

  const genStart = Date.now();
  let genRes;
  try {
    genRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(selectedModel)}:generateContent`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: 'Return only JSON: {"connected":true}' }] }],
          generationConfig: { temperature: 0, maxOutputTokens: 32 },
        }),
        signal: AbortSignal.timeout(20_000),
      },
    );
  } catch (err) {
    console.log(
      JSON.stringify(
        {
          ok: false,
          stage: "generateContent",
          selectedModel,
          networkError: err instanceof Error ? err.message : "Network error",
          elapsedMs: Date.now() - genStart,
        },
        null,
        2,
      ),
    );
    process.exit(1);
  }

  const genElapsedMs = Date.now() - genStart;
  const genText = await genRes.text();

  if (!genRes.ok) {
    console.log(
      JSON.stringify(
        {
          ok: false,
          timestampUtc: new Date().toISOString(),
          stage: "generateContent",
          authMethod: "x-goog-api-key",
          selectedModel,
          modelDiscoveryStatus: discoveryRes.status,
          modelDiscoveryElapsedMs: discoveryElapsedMs,
          elapsedMs: genElapsedMs,
          error: sanitizeGoogleError(genRes.status, genText),
        },
        null,
        2,
      ),
    );
    process.exit(1);
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        timestampUtc: new Date().toISOString(),
        authMethod: "x-goog-api-key",
        selectedModel,
        modelDiscoveryStatus: discoveryRes.status,
        modelDiscoveryElapsedMs: discoveryElapsedMs,
        generateContentStatus: genRes.status,
        generateContentElapsedMs: genElapsedMs,
      },
      null,
      2,
    ),
  );
}

main();
