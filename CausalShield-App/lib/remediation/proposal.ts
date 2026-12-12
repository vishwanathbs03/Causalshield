import { createHash, randomUUID } from "node:crypto";
import type {
  InvestigationResult,
  RemediationProposal,
} from "@/lib/contracts";
import { getActiveCustomerConfig } from "@/lib/telemetry";

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export type ProtectedBaseline = {
  baselineId: string;
  baselineConfig: Record<string, unknown>;
  baselineJson: string;
  baselineDigest: string;
};

export function captureProtectedBaseline(incidentId: string): ProtectedBaseline {
  const baselineConfig = { ...getActiveCustomerConfig() };
  const baselineJson = JSON.stringify(baselineConfig, null, 2);
  const baselineDigest = sha256Hex(baselineJson);
  return {
    baselineId: `BASE-${incidentId}`,
    baselineConfig,
    baselineJson,
    baselineDigest,
  };
}

export function buildTypedRemediationProposal(input: {
  incidentId: string;
  investigation: InvestigationResult | undefined;
  baseline: ProtectedBaseline;
}): RemediationProposal {
  const { incidentId, investigation, baseline } = input;

  if (!incidentId || incidentId === "—") {
    throw new Error("A valid active incident is required before generating a remediation proposal.");
  }

  if (!investigation || investigation.incidentId !== incidentId) {
    throw new Error("A completed investigation for this incident is required before remediation.");
  }

  if (investigation.status !== "SUPPORTED") {
    throw new Error(
      `Remediation proposal blocked: investigation status is '${investigation.status}', not 'SUPPORTED'.`,
    );
  }

  const primaryHypothesis = investigation.hypotheses[0];
  if (!primaryHypothesis) {
    throw new Error("Remediation proposal blocked: no supported hypothesis was found.");
  }

  const availableNodes = new Map(
    investigation.evidenceNodes
      .filter((node) => node.available)
      .map((node) => [node.sourceId, node]),
  );

  const validSupporting = primaryHypothesis.supportingSourceIds.filter((id) =>
    availableNodes.has(id),
  );
  if (validSupporting.length === 0) {
    throw new Error("Remediation proposal blocked: supporting evidence references are missing or unavailable.");
  }

  const codeEvidence = availableNodes.get("EVD-CHECKOUT-CODE");
  if (!codeEvidence || !codeEvidence.excerpt.includes("PAYMENTS_API_URL")) {
    throw new Error(
      "Remediation proposal blocked: collected checkout code evidence (EVD-CHECKOUT-CODE) does not confirm expected key PAYMENTS_API_URL.",
    );
  }

  const configEvidence = availableNodes.get("EVD-CONFIG-STATE");
  if (!configEvidence || !configEvidence.excerpt.includes("PAYMENT_API_URL")) {
    throw new Error(
      "Remediation proposal blocked: collected configuration evidence (EVD-CONFIG-STATE) does not confirm mismatched key PAYMENT_API_URL.",
    );
  }

  if (
    typeof baseline.baselineConfig.PAYMENT_API_URL !== "string" ||
    "PAYMENTS_API_URL" in baseline.baselineConfig
  ) {
    throw new Error(
      "Remediation proposal blocked: active baseline does not match the expected PAYMENT_API_URL mismatch state.",
    );
  }

  const proposalId = `PROP-${randomUUID().slice(0, 8).toUpperCase()}`;
  const createdAt = new Date().toISOString();

  const proposalCore = {
    proposalId,
    incidentId,
    hypothesisId: primaryHypothesis.hypothesisId,
    baselineId: baseline.baselineId,
    baselineDigest: baseline.baselineDigest,
    targetId: "demo-store/preview-config" as const,
    operation: "RENAME_CONFIGURATION_KEY" as const,
    expectedBefore: "PAYMENT_API_URL" as const,
    expectedAfter: "PAYMENTS_API_URL" as const,
    supportingSourceIds: validSupporting,
    reason:
      "Checkout implementation expects PAYMENTS_API_URL while the active synthetic preview configuration contains PAYMENT_API_URL.",
    createdAt,
    status: "PROPOSED" as const,
  };

  const proposalDigest = sha256Hex(JSON.stringify(proposalCore));
  return {
    ...proposalCore,
    proposalDigest,
  };
}
