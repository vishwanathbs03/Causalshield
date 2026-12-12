import { z } from "zod";

export const ContextSourceSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.enum(["runtime", "diagnostic", "code", "config", "runbook", "git"]),
  observedAt: z.string(),
  freshness: z.enum(["current", "stale", "unknown"]),
  authority: z.number().min(0).max(1),
  fingerprint: z.string(),
  excerpt: z.string(),
});

export const EvidenceClaimSchema = z.object({
  id: z.string(),
  claim: z.string(),
  sourceIds: z.array(z.string()).min(1),
  confidence: z.number().min(0).max(1),
});

export const ContextConflictSchema = z.object({
  id: z.string(),
  title: z.string(),
  sourceIds: z.array(z.string()).min(2),
  currentValue: z.string(),
  staleValue: z.string(),
  resolution: z.string(),
});

export const IncidentContextPackSchema = z.object({
  incidentId: z.string(),
  createdAt: z.string(),
  sources: z.array(ContextSourceSchema).min(5),
  claims: z.array(EvidenceClaimSchema),
  conflicts: z.array(ContextConflictSchema),
});

export const AgentResultSchema = z.object({
  role: z.enum(["investigator", "remediator", "verifier"]),
  runId: z.string().optional(),
  status: z.enum(["pending", "running", "completed", "failed"]),
  output: z.record(z.string(), z.unknown()).optional(),
  error: z.string().optional(),
});

export const IncidentEventSchema = z.object({
  id: z.string(),
  at: z.string(),
  kind: z.enum(["alert", "context", "agent", "policy", "verification", "release", "error"]),
  label: z.string(),
  detail: z.string(),
  role: z.enum(["investigator", "remediator", "verifier"]).optional(),
});

export const FinalResultSchema = z.object({
  status: z.enum(["READY_FOR_APPROVAL", "BLOCKED", "FAILED", "RUNNING"]),
  productionStatus: z.number().optional(),
  previewStatus: z.number().optional(),
  checksPassed: z.number().int().min(0),
  checksFailed: z.number().int().min(0),
  changedFiles: z.array(z.string()),
  pullRequestUrl: z.string().url().optional(),
  productionChanged: z.boolean(),
  reason: z.string().optional(),
});

export type ContextSource = z.infer<typeof ContextSourceSchema>;
export type IncidentContextPack = z.infer<typeof IncidentContextPackSchema>;
export type AgentResult = z.infer<typeof AgentResultSchema>;
export type IncidentEvent = z.infer<typeof IncidentEventSchema>;
export type FinalResult = z.infer<typeof FinalResultSchema>;

export const SecurityRoleSchema = z.enum(["Investigator", "Remediator", "Verifier", "Reviewer"]);
export type SecurityRole = z.infer<typeof SecurityRoleSchema>;

export const AgentPrincipalSchema = z.object({
  actorId: z.string().min(1),
  role: SecurityRoleSchema,
  trusted: z.boolean(),
  source: z.literal("server-synthetic-principal"),
});
export type AgentPrincipal = z.infer<typeof AgentPrincipalSchema>;

export const ToolDecisionSchema = z.enum(["ALLOWED", "DENIED"]);
export type ToolDecision = z.infer<typeof ToolDecisionSchema>;

export const ExecutionOutcomeSchema = z.enum(["NOT_EXECUTED", "SUCCESS", "FAILED"]);
export type ExecutionOutcome = z.infer<typeof ExecutionOutcomeSchema>;

export const SecurityAuditEventSchema = z.object({
  auditId: z.string().min(1),
  seq: z.number().int().min(1).optional(),
  incidentId: z.string().min(1),
  actorId: z.string().min(1),
  role: z.string().min(1),
  action: z.string().min(1),
  decision: ToolDecisionSchema,
  reason: z.string().min(1),
  timestamp: z.string().min(1),
  executionOutcome: ExecutionOutcomeSchema,
  requestId: z.string().min(1),
  prevHash: z.string().length(64).optional(),
  entryHash: z.string().length(64).optional(),
});
export type SecurityAuditEvent = z.infer<typeof SecurityAuditEventSchema>;

export const AuditChainStatusSchema = z.enum([
  "EMPTY",
  "VALID_COMPLETE",
  "VALID_RETAINED_WINDOW",
  "INVALID",
]);
export type AuditChainStatus = z.infer<typeof AuditChainStatusSchema>;

export const AuditChainVerificationSchema = z.object({
  valid: z.boolean(),
  status: AuditChainStatusSchema,
  checkedCount: z.number().int().nonnegative(),
  brokenAtSeq: z.number().int().nullable(),
  truncated: z.boolean(),
  evictedCount: z.number().int().nonnegative(),
  retainedFromSeq: z.number().int().nullable(),
  genesisVerified: z.boolean(),
  anchorVerified: z.boolean(),
  reason: z.string().optional(),
});
export type AuditChainVerificationResult = z.infer<typeof AuditChainVerificationSchema>;

export const SanitizedEvidenceSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  type: z.string().min(1),
  content: z.string(),
  observedAt: z.string(),
  redacted: z.literal(true),
});
export type SanitizedEvidence = z.infer<typeof SanitizedEvidenceSchema>;

export const EvidenceSourceTypeSchema = z.enum([
  "customer_event",
  "pre_fault",
  "code",
  "config",
  "runbook",
]);
export type EvidenceSourceType = z.infer<typeof EvidenceSourceTypeSchema>;

export const EvidenceNodeSchema = z.object({
  sourceId: z.string().min(1),
  incidentId: z.string().min(1),
  sourceType: EvidenceSourceTypeSchema,
  title: z.string().min(1),
  observedAt: z.string().min(1),
  fingerprint: z.string().min(1),
  excerpt: z.string(),
  provenance: z.string().min(1),
  available: z.boolean(),
});
export type EvidenceNode = z.infer<typeof EvidenceNodeSchema>;

export const EvidenceEdgeRelationSchema = z.enum(["SUPPORTS", "CONTRADICTS", "RELATED_TO"]);
export type EvidenceEdgeRelation = z.infer<typeof EvidenceEdgeRelationSchema>;

export const EvidenceEdgeSchema = z.object({
  id: z.string().min(1),
  fromId: z.string().min(1),
  toId: z.string().min(1),
  relation: EvidenceEdgeRelationSchema,
  label: z.string().min(1),
});
export type EvidenceEdge = z.infer<typeof EvidenceEdgeSchema>;

export const UncertaintyLevelSchema = z.enum(["LOW", "MEDIUM", "HIGH"]);
export type UncertaintyLevel = z.infer<typeof UncertaintyLevelSchema>;

export const InvestigationHypothesisSchema = z.object({
  hypothesisId: z.string().min(1),
  title: z.string().min(1),
  explanation: z.string().min(1),
  supportingSourceIds: z.array(z.string().min(1)),
  contradictingSourceIds: z.array(z.string().min(1)),
  uncertainty: UncertaintyLevelSchema,
  suggestedNextStep: z.string().min(1),
});
export type InvestigationHypothesis = z.infer<typeof InvestigationHypothesisSchema>;

export const InvestigationStatusSchema = z.enum([
  "SUPPORTED",
  "INCONCLUSIVE",
  "FAILED",
  "MODEL_UNAVAILABLE",
  "RATE_LIMITED",
  "QUOTA_EXHAUSTED",
  "TIMEOUT",
  "INVALID_MODEL_RESPONSE",
]);
export type InvestigationStatus = z.infer<typeof InvestigationStatusSchema>;

export const GeminiErrorCategorySchema = z.enum([
  "RATE_LIMITED",
  "QUOTA_EXHAUSTED",
  "BILLING_RESTRICTED",
  "PROJECT_RESTRICTED",
  "HTTP_429_CAUSE_UNDETERMINED",
  "AUTHENTICATION_FAILED",
  "MODEL_NOT_AVAILABLE",
  "PROVIDER_UNAVAILABLE",
  "TIMEOUT",
  "INVALID_MODEL_RESPONSE",
]);
export type GeminiErrorCategory = z.infer<typeof GeminiErrorCategorySchema>;

export const ModelMetadataSchema = z.object({
  provider: z.string().min(1),
  model: z.string().min(1),
  elapsedMs: z.number().nonnegative(),
  stepsUsed: z.number().int().nonnegative(),
});
export type ModelMetadata = z.infer<typeof ModelMetadataSchema>;

export const InvestigationResultSchema = z.object({
  status: InvestigationStatusSchema,
  incidentId: z.string().min(1),
  summary: z.string().min(1),
  hypotheses: z.array(InvestigationHypothesisSchema),
  usedSourceIds: z.array(z.string().min(1)),
  unavailableSourceIds: z.array(z.string().min(1)),
  evidenceNodes: z.array(EvidenceNodeSchema),
  evidenceEdges: z.array(EvidenceEdgeSchema),
  modelMetadata: ModelMetadataSchema.optional(),
  errorCategory: GeminiErrorCategorySchema.optional(),
  retryAfter: z.string().optional(),
  isTestFixture: z.boolean().optional(),
  error: z.string().optional(),
  completedAt: z.string().min(1),
});
export type InvestigationResult = z.infer<typeof InvestigationResultSchema>;

export const RemediationOperationSchema = z.literal("RENAME_CONFIGURATION_KEY");
export type RemediationOperation = z.infer<typeof RemediationOperationSchema>;

export const RemediationTargetSchema = z.literal("demo-store/preview-config");
export type RemediationTarget = z.infer<typeof RemediationTargetSchema>;

export const RemediationProposalStatusSchema = z.enum([
  "PROPOSED",
  "VALIDATED",
  "REJECTED",
  "APPLIED_TO_CANDIDATE",
]);
export type RemediationProposalStatus = z.infer<typeof RemediationProposalStatusSchema>;

export const Sha256DigestSchema = z.string().regex(/^[a-f0-9]{64}$/i);
export type CandidateDigest = z.infer<typeof Sha256DigestSchema>;

export const RemediationProposalSchema = z
  .object({
    proposalId: z.string().min(1),
    incidentId: z.string().regex(/^INC-[A-Z0-9-]+$/i),
    hypothesisId: z.string().min(1),
    baselineId: z.string().min(1),
    baselineDigest: Sha256DigestSchema,
    targetId: RemediationTargetSchema,
    operation: RemediationOperationSchema,
    expectedBefore: z.literal("PAYMENT_API_URL"),
    expectedAfter: z.literal("PAYMENTS_API_URL"),
    supportingSourceIds: z.array(z.string().min(1)).min(1),
    reason: z.string().min(1),
    createdAt: z.string().min(1),
    status: RemediationProposalStatusSchema,
    proposalDigest: Sha256DigestSchema,
  })
  .strict();
export type RemediationProposal = z.infer<typeof RemediationProposalSchema>;

export const PolicyDecisionSchema = z
  .object({
    allowed: z.boolean(),
    reasons: z.array(z.string()),
    checkedAt: z.string().min(1),
    auditId: z.string().optional(),
  })
  .strict();
export type PolicyDecision = z.infer<typeof PolicyDecisionSchema>;

export const CandidateMetadataSchema = z
  .object({
    candidateId: z.string().min(1),
    incidentId: z.string().regex(/^INC-[A-Z0-9-]+$/i),
    proposalId: z.string().min(1),
    baselineId: z.string().min(1),
    baselineDigest: Sha256DigestSchema,
    candidateDigest: Sha256DigestSchema,
    candidatePath: z.string().min(1),
    beforeConfig: z.record(z.string(), z.unknown()),
    afterConfig: z.record(z.string(), z.unknown()),
    changedKeys: z.array(z.string()),
    createdAt: z.string().min(1),
    stale: z.boolean(),
  })
  .strict();
export type CandidateMetadata = z.infer<typeof CandidateMetadataSchema>;

export const VerificationVerdictSchema = z.enum([
  "PASS",
  "FAIL",
  "ENVIRONMENT_ERROR",
  "INCONCLUSIVE",
]);
export type VerificationVerdict = z.infer<typeof VerificationVerdictSchema>;

export const VerificationCheckSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    originalResult: z.string(),
    candidateResult: z.string(),
    passed: z.boolean(),
    detail: z.string(),
    elapsedMs: z.number().nonnegative(),
  })
  .strict();
export type VerificationCheck = z.infer<typeof VerificationCheckSchema>;

export const VerificationResultSchema = z
  .object({
    verificationId: z.string().min(1),
    incidentId: z.string().regex(/^INC-[A-Z0-9-]+$/i),
    proposalId: z.string().min(1),
    proposalDigest: Sha256DigestSchema,
    candidateId: z.string().min(1),
    candidateDigest: Sha256DigestSchema,
    baselineDigest: Sha256DigestSchema,
    verdict: VerificationVerdictSchema,
    checks: z.array(VerificationCheckSchema),
    stale: z.boolean(),
    staleReason: z.string().optional(),
    verifiedAt: z.string().min(1),
    failureExplanation: z.string().optional(),
  })
  .strict();
export type VerificationResult = z.infer<typeof VerificationResultSchema>;

export const ApprovalDecisionSchema = z.enum(["APPROVED", "REJECTED"]);
export type ApprovalDecision = z.infer<typeof ApprovalDecisionSchema>;

export const ApprovalStatusSchema = z.enum([
  "PENDING_REVIEW",
  "APPROVED",
  "REJECTED",
  "STALE",
  "BLOCKED",
]);
export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;

export const ReviewerIdentitySchema = z
  .object({
    actorId: z.string().min(1),
    role: z.literal("Reviewer"),
    trusted: z.boolean(),
    source: z.literal("server-synthetic-principal"),
  })
  .strict();
export type ReviewerIdentity = z.infer<typeof ReviewerIdentitySchema>;

export const ReviewRequestSchema = z
  .object({
    proposalId: z.string().min(1),
    candidateId: z.string().min(1),
    verificationId: z.string().min(1),
    candidateDigest: Sha256DigestSchema,
    confirmed: z.literal(true),
    comment: z.string().max(500).optional(),
  })
  .strict();
export type ReviewRequest = z.infer<typeof ReviewRequestSchema>;

export const ApprovalRecordSchema = z
  .object({
    approvalId: z.string().min(1),
    incidentId: z.string().regex(/^INC-[A-Z0-9-]+$/i),
    proposalId: z.string().min(1),
    candidateId: z.string().min(1),
    candidateDigest: Sha256DigestSchema,
    baselineDigest: Sha256DigestSchema,
    verificationId: z.string().min(1),
    verificationVerdict: VerificationVerdictSchema,
    reviewerId: z.string().min(1),
    reviewerRole: z.string().min(1),
    decision: ApprovalDecisionSchema,
    reason: z.string().min(1),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
    status: ApprovalStatusSchema,
  })
  .strict();
export type ApprovalRecord = z.infer<typeof ApprovalRecordSchema>;

export const ReportStatusSchema = z.enum(["NOT_GENERATED", "GENERATED"]);
export type ReportStatus = z.infer<typeof ReportStatusSchema>;

export const ReportExportFormatSchema = z.enum(["json", "html"]);
export type ReportExportFormat = z.infer<typeof ReportExportFormatSchema>;

export const IncidentReportSchema = z
  .object({
    reportId: z.string().min(1),
    incidentId: z.string().regex(/^INC-[A-Z0-9-]+$/i),
    reportStatus: ReportStatusSchema,
    createdAt: z.string().min(1),
    deploymentStatus: z.enum([
      "NOT DEPLOYED — MANUAL RELEASE REQUIRED",
      "VERIFIED AND HUMAN-APPROVED — NOT DEPLOYED",
    ]),
    overview: z.object({
      service: z.string(),
      initialHttpStatus: z.number(),
      createdAt: z.string(),
      workflowStatus: z.string(),
    }),
    originalFailure: z.object({
      eventId: z.string(),
      requestId: z.string(),
      error: z.string(),
      observedAt: z.string(),
    }),
    aiInvestigation: z.object({
      provider: z.string(),
      model: z.string(),
      status: z.string(),
      summary: z.string(),
      elapsedMs: z.number(),
      hypotheses: z.array(InvestigationHypothesisSchema),
    }),
    evidenceSummary: z.object({
      nodes: z.array(EvidenceNodeSchema),
      edges: z.array(EvidenceEdgeSchema),
    }),
    securityAndAudit: z.object({
      allowedCount: z.number().int().nonnegative(),
      deniedCount: z.number().int().nonnegative(),
      redactionCount: z.number().int().nonnegative(),
      policyDecision: PolicyDecisionSchema.optional(),
      auditEvents: z.array(SecurityAuditEventSchema),
    }),
    remediationSummary: z.object({
      proposalId: z.string(),
      candidateId: z.string(),
      targetId: z.string(),
      operation: z.string(),
      expectedBefore: z.string(),
      expectedAfter: z.string(),
      baselineDigest: z.string(),
      candidateDigest: z.string(),
    }),
    verificationResults: z.object({
      verificationId: z.string(),
      verdict: z.string(),
      stale: z.boolean(),
      verifiedAt: z.string(),
      checks: z.array(VerificationCheckSchema),
    }),
    humanReview: z.object({
      approvalId: z.string(),
      reviewerId: z.string(),
      reviewerRole: z.string(),
      decision: z.string(),
      reason: z.string(),
      decidedAt: z.string(),
      candidateDigest: z.string(),
    }),
    limitations: z.array(z.string()),
  })
  .strict();
export type IncidentReport = z.infer<typeof IncidentReportSchema>;

export const RetryEligibilityCodeSchema = z.enum([
  "ELIGIBLE",
  "IN_FLIGHT",
  "ALREADY_SUPPORTED",
  "RATE_LIMITED_COOLDOWN",
  "QUOTA_EXHAUSTED",
  "BILLING_RESTRICTED",
  "PROJECT_RESTRICTED",
  "HTTP_429_CAUSE_UNDETERMINED",
  "AUTHENTICATION_FAILED",
  "MODEL_NOT_AVAILABLE",
]);
export type RetryEligibilityCode = z.infer<typeof RetryEligibilityCodeSchema>;

export const RetryEligibilitySchema = z.object({
  allowed: z.boolean(),
  code: RetryEligibilityCodeSchema,
  buttonLabel: z.string(),
  reason: z.string(),
  retryAfter: z.string().optional(),
});
export type RetryEligibility = z.infer<typeof RetryEligibilitySchema>;
