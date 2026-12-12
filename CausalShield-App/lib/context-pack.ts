import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import { checkoutFor, diagnostics, paths, readConfig } from "@/lib/demo";
import type { ContextSource, IncidentContextPack } from "@/lib/contracts";
import { redactString } from "@/lib/security/redaction";

const execFileAsync = promisify(execFile);

function fingerprint(value: string) {
  return createHash("sha256").update(value).digest("hex").slice(0, 12);
}

function source(input: Omit<ContextSource, "observedAt" | "fingerprint" | "excerpt" | "freshness" | "authority"> & { raw: string }): ContextSource {
  return {
    id: input.id,
    label: input.label,
    type: input.type,
    freshness: "unknown",
    authority: 0,
    observedAt: new Date().toISOString(),
    fingerprint: fingerprint(input.raw),
    excerpt: redactString(input.raw).slice(0, 280),
  };
}

async function gitExcerpt() {
  try {
    const { stdout } = await execFileAsync("git", ["log", "-1", "--format=%h %s"], { cwd: process.cwd() });
    return stdout.trim() || "No commits yet";
  } catch {
    return "Git metadata unavailable";
  }
}

export async function buildContextPack(incidentId: string): Promise<IncidentContextPack> {
  const [productionResult, diagnostic, code, production, preview, runbook, git] = await Promise.all([
    checkoutFor("production"),
    diagnostics(),
    readFile(paths.checkout, "utf8"),
    readConfig("production"),
    readConfig("preview"),
    readFile(paths.runbook, "utf8"),
    gitExcerpt(),
  ]);

  const productionKeys = Object.keys(production);
  const previewKeys = Object.keys(preview);

  const sources: ContextSource[] = [
    source({
      id: "runtime",
      label: "Production HTTP observation",
      type: "runtime",
      raw: `POST /production/checkout -> ${productionResult.status}; ${productionResult.ok ? "ok" : productionResult.error}`,
    }),
    source({
      id: "diagnostics",
      label: "Sanitized diagnostics",
      type: "diagnostic",
      raw: JSON.stringify(diagnostic),
    }),
    source({
      id: "code",
      label: "Current checkout code",
      type: "code",
      raw: code,
    }),
    source({
      id: "production-config",
      label: "Production configuration keys",
      type: "config",
      raw: `keys=[${productionKeys.join(", ")}] (values redacted)`,
    }),
    source({
      id: "preview-config",
      label: "Preview configuration keys",
      type: "config",
      raw: `keys=[${previewKeys.join(", ")}] (values redacted)`,
    }),
    source({
      id: "runbook",
      label: "Checkout recovery runbook",
      type: "runbook",
      raw: runbook,
    }),
    source({
      id: "git",
      label: "Source revision",
      type: "git",
      raw: git,
    }),
  ];

  const conflicts: IncidentContextPack["conflicts"] = [];
  if (code.includes("PAYMENTS_API_URL") && (productionKeys.includes("PAYMENT_API_URL") || previewKeys.includes("PAYMENT_API_URL"))) {
    conflicts.push({
      id: "observed-key-mismatch",
      title: "Observed configuration key mismatch",
      sourceIds: ["code", "production-config", "preview-config"],
      currentValue: "PAYMENTS_API_URL",
      staleValue: "PAYMENT_API_URL",
      resolution: "Observed key difference between code and config; interpretation pending Investigator.",
    });
  }

  return {
    incidentId,
    createdAt: new Date().toISOString(),
    sources,
    claims: [],
    conflicts,
  };
}
