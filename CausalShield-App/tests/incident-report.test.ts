import { beforeEach, describe, expect, it } from "vitest";
import { POST as postCustomerCheckout } from "@/app/api/demo/customer/checkout/route";
import { POST as postFault } from "@/app/api/demo/fault/route";
import { POST as postApprove } from "@/app/api/incidents/[incidentId]/approve/route";
import { POST as postReject } from "@/app/api/incidents/[incidentId]/reject/route";
import { POST as postRemediate } from "@/app/api/incidents/[incidentId]/remediate/route";
import { GET as getReport, POST as postReport } from "@/app/api/incidents/[incidentId]/report/route";
import { POST as postResetIncident } from "@/app/api/incidents/reset/route";
import { POST as postVerify } from "@/app/api/incidents/[incidentId]/verify/route";
import { resetApprovalStoreForTests } from "@/lib/approval/store";
import { getIncident, saveInvestigationResult } from "@/lib/incidents";
import { runBoundedInvestigation, type ModelInvoker } from "@/lib/investigation/engine";
import { generateIncidentReport, resetReportStoreForTests } from "@/lib/reports/incident-report";
import { recordAuditEvent, resetAuditEvents } from "@/lib/security/audit";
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
      model: "mock-gemini-test",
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
    model: "mock-gemini-test",
    elapsedMs: 9,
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
          suggestedNextStep: "Rename PAYMENT_API_URL to PAYMENTS_API_URL.",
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

describe("Phase 6 Final Incident Report Generator & Export API", () => {
  beforeEach(async () => {
    await postResetIncident();
    resetAuditEvents();
    resetWorkflowEvents();
    resetApprovalStoreForTests();
    resetReportStoreForTests();
  });

  it("T16–T22 & T25: generates complete redacted report with JSON and HTML export after approval", async () => {
    const incident = await setupVerifiedIncident();

    // Inject a dummy secret into an audit record to verify T21 redaction
    recordAuditEvent({
      incidentId: incident.id,
      actorId: "agent-investigator-demo",
      role: "Investigator",
      action: "read_evidence",
      decision: "ALLOWED",
      reason: "Header Authorization: Bearer DUMMY_REPORT_SECRET_123456",
      executionOutcome: "SUCCESS",
      requestId: "REQ-SECRET",
    });

    await postApprove(
      new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/approve`, {
        method: "POST",
        headers: { host: "127.0.0.1:3001", "content-type": "application/json" },
        body: JSON.stringify({
          proposalId: incident.proposal!.proposalId,
          candidateId: incident.candidate!.candidateId,
          verificationId: incident.verification!.verificationId,
          candidateDigest: incident.verification!.candidateDigest,
          confirmed: true,
          comment: "Approved for manual release.",
        }),
      }),
      { params: Promise.resolve({ incidentId: incident.id }) },
    );

    const genRes = await postReport(
      new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/report`, { method: "POST" }),
      { params: Promise.resolve({ incidentId: incident.id }) },
    );
    expect(genRes.status).toBe(200);
    const genBody = (await genRes.json()) as {
      ok: boolean;
      report: {
        reportId: string;
        incidentId: string;
        deploymentStatus: string;
        aiInvestigation: { model: string; status: string };
        evidenceSummary: { nodes: Array<{ sourceId: string }> };
        verificationResults: { verdict: string; checks: unknown[] };
        humanReview: { reviewerId: string; decision: string };
      };
    };

    expect(genBody.ok).toBe(true);
    expect(genBody.report.incidentId).toBe(incident.id);
    expect(genBody.report.aiInvestigation.model).toBe("mock-gemini-test");
    expect(genBody.report.aiInvestigation.status).toBe("SUPPORTED");
    expect(genBody.report.evidenceSummary.nodes.map((n) => n.sourceId)).toContain("EVD-CHECKOUT-CODE");
    expect(genBody.report.verificationResults.verdict).toBe("PASS");
    expect(genBody.report.verificationResults.checks).toHaveLength(9);
    expect(genBody.report.humanReview.reviewerId).toBe("agent-reviewer-demo");
    expect(genBody.report.humanReview.decision).toBe("APPROVED");
    expect(genBody.report.deploymentStatus).toBe("VERIFIED AND HUMAN-APPROVED — NOT DEPLOYED");

    // T21: secret redaction
    expect(JSON.stringify(genBody.report)).not.toContain("DUMMY_REPORT_SECRET_123456");

    // T25: JSON and HTML export
    const jsonRes = await getReport(
      new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/report?format=json`),
      { params: Promise.resolve({ incidentId: incident.id }) },
    );
    expect(jsonRes.status).toBe(200);

    const htmlRes = await getReport(
      new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/report?format=html`),
      { params: Promise.resolve({ incidentId: incident.id }) },
    );
    expect(htmlRes.status).toBe(200);
    const html = await htmlRes.text();
    expect(html).toContain(genBody.report.reportId);
    expect(html).toContain("VERIFIED AND HUMAN-APPROVED — NOT DEPLOYED");
    expect(html).not.toContain("DUMMY_REPORT_SECRET_123456");
  });

  it("T23 & T24: rejects report before decision, marks missing fields NOT_RUN/NOT_AVAILABLE, and isolates incidents", async () => {
    const incident = await setupVerifiedIncident();

    // Cannot generate report before human decision
    const premature = await postReport(
      new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/report`, { method: "POST" }),
      { params: Promise.resolve({ incidentId: incident.id }) },
    );
    expect(premature.status).toBe(400);

    // Reject path report
    await postReject(
      new Request(`http://127.0.0.1:3001/api/incidents/${incident.id}/reject`, {
        method: "POST",
        headers: { host: "127.0.0.1:3001", "content-type": "application/json" },
        body: JSON.stringify({
          proposalId: incident.proposal!.proposalId,
          candidateId: incident.candidate!.candidateId,
          verificationId: incident.verification!.verificationId,
          candidateDigest: incident.verification!.candidateDigest,
          confirmed: true,
          comment: "Rejected for testing.",
        }),
      }),
      { params: Promise.resolve({ incidentId: incident.id }) },
    );

    // Add an audit event from another incident to verify T24 isolation
    const otherAudit = recordAuditEvent({
      incidentId: "INC-OTHER-999",
      actorId: "agent-investigator-demo",
      role: "Investigator",
      action: "read_evidence",
      decision: "ALLOWED",
      reason: "Other incident event",
      executionOutcome: "SUCCESS",
      requestId: "REQ-OTHER",
    });

    const current = getIncident();
    current.verification = undefined;
    const reportRes = generateIncidentReport({
      incident: current,
      auditEvents: [otherAudit],
    });
    expect(reportRes.ok).toBe(true);
    if (reportRes.ok) {
      expect(reportRes.report.deploymentStatus).toBe("NOT DEPLOYED — MANUAL RELEASE REQUIRED");
      expect(reportRes.report.verificationResults.verdict).toBe("NOT_RUN");
      expect(reportRes.report.securityAndAudit.auditEvents).toHaveLength(0);
    }
  });
});
