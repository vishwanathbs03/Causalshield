import { readFileSync } from "node:fs";
import type {
  VerificationCheck,
  VerificationResult,
  VerificationVerdict,
} from "@/lib/contracts";
import { sha256Hex } from "@/lib/remediation/proposal";

export function computeVerificationVerdict(input: {
  checks: VerificationCheck[];
  environmentError?: string;
  inconclusiveReason?: string;
}): { verdict: VerificationVerdict; failureExplanation?: string } {
  if (input.environmentError) {
    return {
      verdict: "ENVIRONMENT_ERROR",
      failureExplanation: input.environmentError,
    };
  }
  if (input.inconclusiveReason) {
    return {
      verdict: "INCONCLUSIVE",
      failureExplanation: input.inconclusiveReason,
    };
  }
  if (input.checks.length === 0) {
    return {
      verdict: "INCONCLUSIVE",
      failureExplanation: "No verification checks were executed.",
    };
  }
  const failed = input.checks.filter((check) => !check.passed);
  if (failed.length > 0) {
    return {
      verdict: "FAIL",
      failureExplanation: failed.map((c) => `${c.id}: ${c.detail}`).join(" | "),
    };
  }
  return { verdict: "PASS" };
}

export function checkCandidateStaleness(
  candidatePath: string,
  expectedDigest: string,
): { stale: boolean; actualDigest?: string; reason?: string } {
  try {
    const raw = readFileSync(candidatePath, "utf8");
    const actualDigest = sha256Hex(raw);
    if (actualDigest !== expectedDigest) {
      return {
        stale: true,
        actualDigest,
        reason: `Candidate content digest changed (${actualDigest.slice(0, 12)} != ${expectedDigest.slice(0, 12)}). Re-verification required.`,
      };
    }
    return { stale: false, actualDigest };
  } catch {
    return {
      stale: true,
      reason: "Candidate file is missing or unreadable on disk.",
    };
  }
}

export function applyStalenessToVerification(
  verification: VerificationResult | undefined,
  candidatePath: string | undefined,
): VerificationResult | undefined {
  if (!verification || !candidatePath) return verification;
  if (verification.stale) return verification;

  const check = checkCandidateStaleness(candidatePath, verification.candidateDigest);
  if (!check.stale) return verification;

  return {
    ...verification,
    stale: true,
    staleReason: check.reason,
    verdict: "INCONCLUSIVE",
    failureExplanation: check.reason,
  };
}
