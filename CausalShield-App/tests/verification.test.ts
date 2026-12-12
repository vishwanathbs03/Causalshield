import { readFile, rm, writeFile } from "node:fs/promises";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as postCustomerCheckout } from "@/app/api/demo/customer/checkout/route";
import { POST as postFault } from "@/app/api/demo/fault/route";
import { POST as postRemediate } from "@/app/api/incidents/[incidentId]/remediate/route";
import { POST as postVerify } from "@/app/api/incidents/[incidentId]/verify/route";
import { GET as getCurrentIncident } from "@/app/api/incidents/current/route";
import { POST as postResetIncident } from "@/app/api/incidents/reset/route";
import { paths } from "@/lib/demo";
import { getIncident, saveInvestigationResult } from "@/lib/incidents";
import { runBoundedInvestigation, type ModelInvoker } from "@/lib/investigation/engine";
import { evaluateRemediationPolicy } from "@/lib/policy";
import { runRemediation } from "@/lib/remediation/engine";
import { captureProtectedBaseline, sha256Hex } from "@/lib/remediation/proposal";
import { getAuditEvents, resetAuditEvents } from "@/lib/security/audit";
import { resolveSyntheticDemoPrincipal } from "@/lib/security/gateway";
import { runIndependentVerification } from "@/lib/verification/oracle";
import { deriveNodeStates } from "@/lib/workflow/contracts";
import { getWorkflowEventsSince, resetWorkflowEvents } from "@/lib/workflow/events";

function devFault(fault: "normal" | "configuration_mismatch") {
  return postFault(
    new Request("http://127.0.0.1:3001/api/demo/fault", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3001",
        "x-causalshield-operator": "developer",
        "content-type": "application/json",
      },
      body: JSON.stringify({ fault }),
    }),
  );
}

function customerCheckout() {
  return postCustomerCheckout(
    new Request("http://127.0.0.1:3001/api/demo/customer/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ productId: "wireless-headphones", quantity: 1 }),
    }),
  );
}

const supportedModelInvoker: ModelInvoker = async ({ userPrompt }) => {
  const parsed = JSON.parse(userPrompt) as { observedEvidence: Array<{ sourceId: string }> };
  const hasCode = parsed.observedEvidence.some((e) => e.sourceId === "EVD-CHECKOUT-CODE");
  if (!hasCode) {
    return {
      ok: true,
      provider: "mock-provider",
      model: "mock-model",
      elapsedMs: 5,
      rawText: JSON.stringify({
        action: "REQUEST_EVIDENCE",
        requestedSourceIds: ["EVD-CHECKOUT-CODE"],
      }),
    };
  }
  return {
    ok: true,
    provider: "mock-provider",
    model: "mock-model",
    elapsedMs: 8,
    rawText: JSON.stringify({
      action: "FINAL_DIAGNOSIS",
      status: "SUPPORTED",
      summary: "Checkout code expects PAYMENTS_API_URL while active config has PAYMENT_API_URL.",
      hypotheses: [
        {
          hypothesisId: "HYP-1",
          title: "Configuration Key Mismatch",
          explanation: "EVD-CHECKOUT-CODE reads PAYMENTS_API_URL while EVD-CONFIG-STATE has PAYMENT_API_URL.",
          supportingSourceIds: ["EVD-CUSTOMER-EVENT", "EVD-CONFIG-STATE", "EVD-CHECKOUT-CODE"],
          contradictingSourceIds: [],
          uncertainty: "LOW",
          suggestedNextStep: "Rename PAYMENT_API_URL to PAYMENTS_API_URL in disposable preview config.",
        },
      ],
      usedSourceIds: ["EVD-CUSTOMER-EVENT", "EVD-CONFIG-STATE", "EVD-CHECKOUT-CODE"],
    }),
  };
};

async function setupSupportedIncident() {
  await devFault("normal");
  await customerCheckout();
  await devFault("configuration_mismatch");
  await customerCheckout();
  const incident = getIncident();
  const inv = await runBoundedInvestigation({ incident, modelInvoker: supportedModelInvoker });
  saveInvestigationResult(incident.id, inv);
  return { incident, investigation: inv };
}

describe("Phase 5 Typed Remediation, Safe Preview Candidate, and Independent Verification", () => {
  beforeEach(async () => {
    await postResetIncident();
    resetAuditEvents();
    resetWorkflowEvents();
  });

  it("T01 & T07 & T08 & T13 & T14: creates typed proposal, isolated candidate, preserves fixtures, and matches SHA-256", async () => {
    const prodBefore = await readFile(paths.production, "utf8");
    const previewBefore = await readFile(paths.preview, "utf8");

    const { incident, investigation } = await setupSupportedIncident();
    const res = runRemediation({ incidentId: incident.id, investigation });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.proposal.targetId).toBe("demo-store/preview-config");
    expect(res.proposal.operation).toBe("RENAME_CONFIGURATION_KEY");
    expect(res.proposal.expectedBefore).toBe("PAYMENT_API_URL");
    expect(res.proposal.expectedAfter).toBe("PAYMENTS_API_URL");

    // Baseline unchanged
    expect(await readFile(paths.production, "utf8")).toBe(prodBefore);
    expect(await readFile(paths.preview, "utf8")).toBe(previewBefore);

    // Candidate isolation & exact scope
    const candidateRaw = await readFile(res.candidate.candidatePath, "utf8");
    const candidateJson = JSON.parse(candidateRaw) as Record<string, unknown>;
    expect(candidateJson.PAYMENTS_API_URL).toBe("https://payments.demostore.internal/v1");
    expect(candidateJson.PAYMENT_API_URL).toBeUndefined();
    expect(candidateJson.release).toBe("demostore-v1");
    expect(sha256Hex(candidateRaw)).toBe(res.candidate.candidateDigest);
  });

  it("T02: blocks remediation proposal when diagnosis is INCONCLUSIVE", async () => {
    await devFault("configuration_mismatch");
    await customerCheckout();
    const incident = getIncident();
    const inv = await runBoundedInvestigation({
      incident,
      modelInvoker: async () => ({
        ok: true,
        provider: "mock",
        model: "mock",
        elapsedMs: 5,
        rawText: JSON.stringify({
          action: "FINAL_DIAGNOSIS",
          status: "INCONCLUSIVE",
          summary: "Insufficient evidence.",
          hypotheses: [],
          usedSourceIds: ["EVD-CUSTOMER-EVENT"],
        }),
      }),
    });

    const res = runRemediation({ incidentId: incident.id, investigation: inv });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toMatch(/INCONCLUSIVE/i);
    }
  });

  it("T03 & T04 & T05 & T06 & T19: policy rejects missing evidence, invented IDs, wrong target/operation, and unauthorized role", async () => {
    const { incident, investigation } = await setupSupportedIncident();
    const baseline = captureProtectedBaseline(incident.id);
    const validRes = runRemediation({ incidentId: incident.id, investigation });
    expect(validRes.ok).toBe(true);
    if (!validRes.ok) return;

    // T04: invented evidence ID
    const invented = evaluateRemediationPolicy({
      proposal: { ...validRes.proposal, supportingSourceIds: ["EVD-INVENTED"] },
      incidentId: incident.id,
      investigation,
      expectedBaselineDigest: baseline.baselineDigest,
      principal: resolveSyntheticDemoPrincipal("Remediator"),
    });
    expect(invented.allowed).toBe(false);

    // T05: wrong target
    const wrongTarget = evaluateRemediationPolicy({
      proposal: { ...validRes.proposal, targetId: "demo/config.production.json" },
      incidentId: incident.id,
      investigation,
      expectedBaselineDigest: baseline.baselineDigest,
      principal: resolveSyntheticDemoPrincipal("Remediator"),
    });
    expect(wrongTarget.allowed).toBe(false);

    // T06: wrong operation
    const wrongOp = evaluateRemediationPolicy({
      proposal: { ...validRes.proposal, operation: "SHELL_EXEC" },
      incidentId: incident.id,
      investigation,
      expectedBaselineDigest: baseline.baselineDigest,
      principal: resolveSyntheticDemoPrincipal("Remediator"),
    });
    expect(wrongOp.allowed).toBe(false);

    // T19: unauthorized role (Investigator instead of Remediator)
    const wrongRole = evaluateRemediationPolicy({
      proposal: validRes.proposal,
      incidentId: incident.id,
      investigation,
      expectedBaselineDigest: baseline.baselineDigest,
      principal: resolveSyntheticDemoPrincipal("Investigator"),
    });
    expect(wrongRole.allowed).toBe(false);
  });

  it("T09 & T10 & T11 & T12 & T16 & T20 & T21: independent verification PASSes all 9 checks, records audit, and updates Nodes 07 & 08", async () => {
    const { incident } = await setupSupportedIncident();

    const remHttp = await postRemediate(
      new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/remediate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ incidentId: incident.id }) },
    );
    expect(remHttp.status).toBe(200);

    const verHttp = await postVerify(
      new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/verify`, {
        method: "POST",
      }),
      { params: Promise.resolve({ incidentId: incident.id }) },
    );
    expect(verHttp.status).toBe(200);
    const verBody = (await verHttp.json()) as {
      ok: boolean;
      verification: { verdict: string; checks: Array<{ id: string; passed: boolean; originalResult: string; candidateResult: string }> };
    };

    expect(verBody.ok).toBe(true);
    expect(verBody.verification.verdict).toBe("PASS");
    expect(verBody.verification.checks.find((c) => c.id === "V01")?.originalResult).toBe("HTTP 500");
    expect(verBody.verification.checks.find((c) => c.id === "V02")?.candidateResult).toBe("HTTP 200");
    expect(verBody.verification.checks.find((c) => c.id === "V03")?.passed).toBe(true);
    expect(verBody.verification.checks.find((c) => c.id === "V04")?.passed).toBe(true);
    expect(verBody.verification.checks.every((c) => c.passed)).toBe(true);

    // Audit records exist for both submit_proposal and run_named_checks
    const audit = getAuditEvents();
    expect(audit.events.some((e) => e.action === "submit_proposal" && e.decision === "ALLOWED")).toBe(true);
    expect(audit.events.some((e) => e.action === "run_named_checks" && e.decision === "ALLOWED")).toBe(true);

    // Workflow Nodes 07 & 08 reach COMPLETED
    const { events } = getWorkflowEventsSince(-1);
    const states = deriveNodeStates(events, { hasActiveIncident: true });
    expect(states.remediation.status).toBe("COMPLETED");
    expect(states.independent_verification.status).toBe("COMPLETED");
  });

  it("T15: tampering with candidate after verification invalidates the prior PASS result", async () => {
    const { incident } = await setupSupportedIncident();
    await postRemediate(
      new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/remediate`, { method: "POST" }),
      { params: Promise.resolve({ incidentId: incident.id }) },
    );
    await postVerify(
      new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/verify`, { method: "POST" }),
      { params: Promise.resolve({ incidentId: incident.id }) },
    );

    const beforeTamper = await (await getCurrentIncident()).json();
    expect(beforeTamper.verification.verdict).toBe("PASS");
    expect(beforeTamper.verification.stale).toBe(false);

    // Tamper with disposable candidate file on disk
    await writeFile(
      beforeTamper.candidate.candidatePath,
      JSON.stringify({ PAYMENTS_API_URL: "https://tampered.example.test", release: "tampered" }, null, 2),
      "utf8",
    );

    const afterTamper = await (await getCurrentIncident()).json();
    expect(afterTamper.verification.stale).toBe(true);
    expect(afterTamper.verification.verdict).toBe("INCONCLUSIVE");
  });

  it("T17 & T18: returns FAIL when a required check fails and ENVIRONMENT_ERROR when candidate file is missing", async () => {
    const { incident, investigation } = await setupSupportedIncident();
    const rem = runRemediation({ incidentId: incident.id, investigation });
    expect(rem.ok).toBe(true);
    if (!rem.ok) return;

    // T17: checkoutFn returns 500 for candidate -> verdict FAIL
    const failVer = runIndependentVerification({
      incidentId: incident.id,
      proposal: rem.proposal,
      candidate: rem.candidate,
      checkoutFn: () => ({ ok: false, status: 500, error: "Forced check failure" }),
    });
    expect(failVer.verdict).toBe("FAIL");

    // T18: remove candidate file -> verdict ENVIRONMENT_ERROR
    await rm(rem.candidate.candidatePath, { force: true });
    const envVer = runIndependentVerification({
      incidentId: incident.id,
      proposal: rem.proposal,
      candidate: rem.candidate,
    });
    expect(envVer.verdict).toBe("ENVIRONMENT_ERROR");
  });
});
