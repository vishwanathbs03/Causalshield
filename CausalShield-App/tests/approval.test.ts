import { writeFile } from "node:fs/promises";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as postCustomerCheckout } from "@/app/api/demo/customer/checkout/route";
import { POST as postFault } from "@/app/api/demo/fault/route";
import { POST as postApprove } from "@/app/api/incidents/[incidentId]/approve/route";
import { POST as postReject } from "@/app/api/incidents/[incidentId]/reject/route";
import { POST as postRemediate } from "@/app/api/incidents/[incidentId]/remediate/route";
import { POST as postResetIncident } from "@/app/api/incidents/reset/route";
import { POST as postVerify } from "@/app/api/incidents/[incidentId]/verify/route";
import {
  getApprovalHistory,
  resetApprovalStoreForTests,
  submitApprovalDecision,
  submitRejectionDecision,
} from "@/lib/approval/store";
import { getIncident, saveInvestigationResult } from "@/lib/incidents";
import { runBoundedInvestigation, type ModelInvoker } from "@/lib/investigation/engine";
import { getAuditEvents, resetAuditEvents } from "@/lib/security/audit";
import { resetWorkflowEvents } from "@/lib/workflow/events";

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
          suggestedNextStep: "Rename PAYMENT_API_URL to PAYMENTS_API_URL in preview.",
        },
      ],
      usedSourceIds: ["EVD-CUSTOMER-EVENT", "EVD-CONFIG-STATE", "EVD-CHECKOUT-CODE"],
    }),
  };
};

async function setupVerifiedIncident() {
  await devFault("normal");
  await customerCheckout();
  await devFault("configuration_mismatch");
  await customerCheckout();
  const incident = getIncident();
  const inv = await runBoundedInvestigation({ incident, modelInvoker: supportedModelInvoker });
  saveInvestigationResult(incident.id, inv);

  await postRemediate(
    new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/remediate`, { method: "POST" }),
    { params: Promise.resolve({ incidentId: incident.id }) },
  );
  await postVerify(
    new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/verify`, { method: "POST" }),
    { params: Promise.resolve({ incidentId: incident.id }) },
  );
  return getIncident();
}

describe("Phase 6 Human Approval & Reviewer Controls", () => {
  beforeEach(async () => {
    await postResetIncident();
    resetAuditEvents();
    resetWorkflowEvents();
    resetApprovalStoreForTests();
  });

  it("T01 & T15 & T30: approves a verified PASS candidate, records audit, and preserves history across safe reset", async () => {
    const incident = await setupVerifiedIncident();
    const res = await postApprove(
      new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/approve`, {
        method: "POST",
        headers: { host: "127.0.0.1:3001", "content-type": "application/json" },
        body: JSON.stringify({
          proposalId: incident.proposal!.proposalId,
          candidateId: incident.candidate!.candidateId,
          verificationId: incident.verification!.verificationId,
          candidateDigest: incident.verification!.candidateDigest,
          confirmed: true,
          comment: "Looks safe after 9/9 checks.",
        }),
      }),
      { params: Promise.resolve({ incidentId: incident.id }) },
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; approval: { decision: string; approvalId: string; reviewerId: string } };
    expect(body.ok).toBe(true);
    expect(body.approval.decision).toBe("APPROVED");
    expect(body.approval.reviewerId).toBe("agent-reviewer-demo");

    // T15: audit recorded
    const auditBeforeReset = getAuditEvents();
    expect(auditBeforeReset.events.some((e) => e.action === "approve_proposal" && e.decision === "ALLOWED")).toBe(true);

    // T30: safe reset clears active workflow state but preserves historical approvals and audit
    await postResetIncident();
    expect(getIncident().id).toBe("—");
    expect(getApprovalHistory().some((a) => a.approvalId === body.approval.approvalId)).toBe(true);
    expect(getAuditEvents().events.some((e) => e.action === "approve_proposal")).toBe(true);
  });

  it("T02 & T03 & T04: rejects approval when verification is missing, FAIL, or INCONCLUSIVE", async () => {
    await devFault("normal");
    await customerCheckout();
    await devFault("configuration_mismatch");
    await customerCheckout();
    const incident = getIncident();
    const inv = await runBoundedInvestigation({ incident, modelInvoker: supportedModelInvoker });
    saveInvestigationResult(incident.id, inv);
    await postRemediate(
      new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/remediate`, { method: "POST" }),
      { params: Promise.resolve({ incidentId: incident.id }) },
    );

    // T02: missing verification
    const missingVer = submitApprovalDecision({
      incident: getIncident(),
      requestBody: {
        proposalId: getIncident().proposal!.proposalId,
        candidateId: getIncident().candidate!.candidateId,
        verificationId: "VER-NONE",
        candidateDigest: getIncident().candidate!.candidateDigest,
        confirmed: true,
      },
    });
    expect(missingVer.ok).toBe(false);

    // T03: FAIL verification
    const verFail = await postVerify(
      new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/verify`, { method: "POST" }),
      { params: Promise.resolve({ incidentId: incident.id }) },
    );
    expect(verFail.status).toBe(200);
    const incWithVer = getIncident();
    incWithVer.verification!.verdict = "FAIL";
    const failedVer = submitApprovalDecision({
      incident: incWithVer,
      requestBody: {
        proposalId: incWithVer.proposal!.proposalId,
        candidateId: incWithVer.candidate!.candidateId,
        verificationId: incWithVer.verification!.verificationId,
        candidateDigest: incWithVer.verification!.candidateDigest,
        confirmed: true,
      },
    });
    expect(failedVer.ok).toBe(false);

    // T04: INCONCLUSIVE verification
    incWithVer.verification!.verdict = "INCONCLUSIVE";
    const incVer = submitApprovalDecision({
      incident: incWithVer,
      requestBody: {
        proposalId: incWithVer.proposal!.proposalId,
        candidateId: incWithVer.candidate!.candidateId,
        verificationId: incWithVer.verification!.verificationId,
        candidateDigest: incWithVer.verification!.candidateDigest,
        confirmed: true,
      },
    });
    expect(incVer.ok).toBe(false);
  });

  it("T05 & T06: blocks approval on candidate digest mismatch / tampering or baseline digest mismatch", async () => {
    const incident = await setupVerifiedIncident();

    // T05: candidate tampered on disk
    await writeFile(
      incident.candidate!.candidatePath,
      JSON.stringify({ PAYMENTS_API_URL: "https://tampered.example.test", release: "tampered" }, null, 2),
      "utf8",
    );

    const staleRes = submitApprovalDecision({
      incident,
      requestBody: {
        proposalId: incident.proposal!.proposalId,
        candidateId: incident.candidate!.candidateId,
        verificationId: incident.verification!.verificationId,
        candidateDigest: incident.verification!.candidateDigest,
        confirmed: true,
      },
    });
    expect(staleRes.ok).toBe(false);
    if (!staleRes.ok) {
      expect(staleRes.status).toBe(409);
      expect(staleRes.code).toBe("CANDIDATE_STALE");
    }

    // T06: baseline digest mismatch
    const incident2 = await setupVerifiedIncident();
    incident2.proposal!.baselineDigest = "0".repeat(64);
    const baseMismatch = submitApprovalDecision({
      incident: incident2,
      requestBody: {
        proposalId: incident2.proposal!.proposalId,
        candidateId: incident2.candidate!.candidateId,
        verificationId: incident2.verification!.verificationId,
        candidateDigest: incident2.verification!.candidateDigest,
        confirmed: true,
      },
    });
    expect(baseMismatch.ok).toBe(false);
  });

  it("T07 & T08: rejects unauthorized reviewer role and browser identity spoofing", async () => {
    const incident = await setupVerifiedIncident();

    // T07: Investigator tries to approve
    const wrongRole = submitApprovalDecision({
      incident,
      requestBody: {
        proposalId: incident.proposal!.proposalId,
        candidateId: incident.candidate!.candidateId,
        verificationId: incident.verification!.verificationId,
        candidateDigest: incident.verification!.candidateDigest,
        confirmed: true,
      },
      explicitPrincipal: {
        actorId: "agent-investigator-demo",
        role: "Investigator",
        trusted: true,
        source: "server-synthetic-principal",
      },
    });
    expect(wrongRole.ok).toBe(false);
    if (!wrongRole.ok) expect(wrongRole.status).toBe(403);

    // T08: Browser spoofs reviewerId / role / isAdmin
    const spoofRes = await postApprove(
      new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/approve`, {
        method: "POST",
        headers: { host: "127.0.0.1:3001", "content-type": "application/json" },
        body: JSON.stringify({
          proposalId: incident.proposal!.proposalId,
          candidateId: incident.candidate!.candidateId,
          verificationId: incident.verification!.verificationId,
          candidateDigest: incident.verification!.candidateDigest,
          confirmed: true,
          reviewerId: "spoofed-admin",
          role: "Reviewer",
          isAdmin: true,
        }),
      }),
      { params: Promise.resolve({ incidentId: incident.id }) },
    );
    expect(spoofRes.status).toBe(400);
  });

  it("T09 & T10 & T11 & T12: rejects wrong incident/proposal and blocks replay/concurrent decisions", async () => {
    const incident = await setupVerifiedIncident();

    // T09: wrong incident
    const wrongInc = await postApprove(
      new Request("http://127.0.0.1:3001/api/incidents/INC-OTHER/approve", {
        method: "POST",
        headers: { host: "127.0.0.1:3001", "content-type": "application/json" },
        body: JSON.stringify({
          proposalId: incident.proposal!.proposalId,
          candidateId: incident.candidate!.candidateId,
          verificationId: incident.verification!.verificationId,
          candidateDigest: incident.verification!.candidateDigest,
          confirmed: true,
        }),
      }),
      { params: Promise.resolve({ incidentId: "INC-OTHER" }) },
    );
    expect(wrongInc.status).toBe(404);

    // T10: wrong proposal
    const wrongProp = submitApprovalDecision({
      incident,
      requestBody: {
        proposalId: "PROP-WRONG",
        candidateId: incident.candidate!.candidateId,
        verificationId: incident.verification!.verificationId,
        candidateDigest: incident.verification!.candidateDigest,
        confirmed: true,
      },
    });
    expect(wrongProp.ok).toBe(false);

    // T11 & T12: first approval succeeds, replay/subsequent reject is blocked (409)
    const first = submitApprovalDecision({
      incident,
      requestBody: {
        proposalId: incident.proposal!.proposalId,
        candidateId: incident.candidate!.candidateId,
        verificationId: incident.verification!.verificationId,
        candidateDigest: incident.verification!.candidateDigest,
        confirmed: true,
      },
    });
    expect(first.ok).toBe(true);

    const replay = submitApprovalDecision({
      incident,
      requestBody: {
        proposalId: incident.proposal!.proposalId,
        candidateId: incident.candidate!.candidateId,
        verificationId: incident.verification!.verificationId,
        candidateDigest: incident.verification!.candidateDigest,
        confirmed: true,
      },
    });
    expect(replay.ok).toBe(false);
    if (!replay.ok) expect(replay.status).toBe(409);

    const conflictingReject = submitRejectionDecision({
      incident,
      requestBody: {
        proposalId: incident.proposal!.proposalId,
        candidateId: incident.candidate!.candidateId,
        verificationId: incident.verification!.verificationId,
        candidateDigest: incident.verification!.candidateDigest,
        confirmed: true,
        comment: "Attempted conflict",
      },
    });
    expect(conflictingReject.ok).toBe(false);
    if (!conflictingReject.ok) expect(conflictingReject.status).toBe(409);
  });

  it("T13 & T14: records rejection with reason and preserves proposal and evidence", async () => {
    const incident = await setupVerifiedIncident();
    const res = await postReject(
      new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/reject`, {
        method: "POST",
        headers: { host: "127.0.0.1:3001", "content-type": "application/json" },
        body: JSON.stringify({
          proposalId: incident.proposal!.proposalId,
          candidateId: incident.candidate!.candidateId,
          verificationId: incident.verification!.verificationId,
          candidateDigest: incident.verification!.candidateDigest,
          confirmed: true,
          comment: "Hold release until maintenance window.",
        }),
      }),
      { params: Promise.resolve({ incidentId: incident.id }) },
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; approval: { decision: string; reason: string } };
    expect(body.ok).toBe(true);
    expect(body.approval.decision).toBe("REJECTED");
    expect(body.approval.reason).toContain("maintenance window");

    // T14: proposal, verification, and investigation remain preserved
    const current = getIncident();
    expect(current.proposal?.proposalId).toBe(incident.proposal!.proposalId);
    expect(current.verification?.verdict).toBe("PASS");
    expect(current.investigation?.status).toBe("SUPPORTED");
  });
});
