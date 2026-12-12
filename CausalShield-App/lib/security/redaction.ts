const SENSITIVE_KEY_PATTERN =
  /^(authorization|password|passwd|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|credential|cookie)$/i;

export function redactString(input: string): string {
  return input
    .replace(/Authorization\s*:\s*Bearer\s+[A-Za-z0-9._\-+/=]+/gi, "Authorization: Bearer [REDACTED]")
    .replace(/\bBearer\s+[A-Za-z0-9._\-+/=]{6,}/gi, "Bearer [REDACTED]")
    .replace(
      /\b((?:api[_-]?key|secret|token|password|passwd|access[_-]?key|private[_-]?key|sk|pk)[_A-Za-z0-9-]*)\s*([:=])\s*("[^"]*"|'[^']*'|[^\s,;}]+)/gi,
      "$1$2[REDACTED]",
    )
    .replace(/(https?:\/\/)([^:\s/@]+):([^@\s/]+)@/gi, "$1[REDACTED]:[REDACTED]@");
}

export function redactValue<T>(value: T, allowlistedFields?: ReadonlySet<string>): T {
  if (typeof value === "string") {
    return redactString(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, allowlistedFields)) as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key) && !allowlistedFields?.has(key)) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = redactValue(nested, allowlistedFields);
      }
    }
    return out as T;
  }
  return value;
}

export function sanitizeEvidence<T extends Record<string, unknown>>(
  evidence: T,
  allowlistedFields: readonly string[],
): Record<string, unknown> {
  const allowed = new Set(allowlistedFields);
  const filtered: Record<string, unknown> = {};
  for (const field of allowlistedFields) {
    if (field in evidence) {
      filtered[field] = redactValue(evidence[field], allowed);
    }
  }
  return filtered;
}
