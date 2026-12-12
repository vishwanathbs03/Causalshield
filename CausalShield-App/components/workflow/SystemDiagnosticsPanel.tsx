"use client";

type ProviderDiagnosticsView = {
  provider: string;
  model: string;
  configured: boolean;
  authMethod?: string;
  endpoint?: string;
  lastStatusCode?: number;
  lastErrorCategory?: string;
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
  stubMode?: string;
  modelDiscoveryStatus?: "PASS" | "FAIL" | "NOT_RUN";
  generateContentPermission?: "PASS" | "FAIL" | "NOT_RUN";
  diagnosticSummary?: string;
  environment?: {
    apiKeyStatus: "Configured" | "Missing";
    runtimeKeyMatchesEnvFile: "Yes" | "No" | "Unknown";
    envStatusCode: string;
    multipleKeySourcesFound: boolean;
    googleApiKeyUsedInstead: boolean;
    projectIdentity: "Unavailable";
    projectIdentityNote: string;
  };
};

type SystemDiagnosticsPanelProps = {
  open: boolean;
  onClose: () => void;
  backendConnected: boolean;
  sseConnected: boolean;
  aiAvailable: boolean;
  aiProvider: string;
  aiModelLabel: string;
  aiError?: string;
  providerDiagnostics?: ProviderDiagnosticsView;
  checkingProvider?: boolean;
  onCheckProvider?: () => void;
  allowedCount: number;
  deniedCount: number;
  auditCount: number;
  incidentId: string;
  workflowState: string;
  activeNodeLabel: string;
  lastUpdatedAt?: string;
};

function fmtTime(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function SystemDiagnosticsPanel({
  open,
  onClose,
  backendConnected,
  sseConnected,
  aiAvailable,
  aiProvider,
  aiModelLabel,
  aiError,
  providerDiagnostics,
  checkingProvider = false,
  onCheckProvider,
  allowedCount,
  deniedCount,
  auditCount,
  incidentId,
  workflowState,
  activeNodeLabel,
  lastUpdatedAt,
}: SystemDiagnosticsPanelProps) {
  if (!open) return null;

  return (
    <section className="ops-diag-panel" aria-label="System Diagnostics">
      <div className="ops-diag-head">
        <strong>SYSTEM DIAGNOSTICS</strong>
        <button type="button" className="ops-btn secondary small" onClick={onClose}>
          Collapse
        </button>
      </div>

      <div className="ops-diag-grid">
        <div className="ops-diag-card">
          <h3>Backend Connection</h3>
          <dl>
            <div><dt>Backend</dt><dd>{backendConnected ? "Connected" : "Disconnected"}</dd></div>
            <div><dt>SSE Stream</dt><dd>{sseConnected ? "Connected (Live)" : "Disconnected"}</dd></div>
            <div><dt>Reconnect</dt><dd>{!backendConnected ? "Offline" : sseConnected ? "Standby" : "Auto-reconnecting"}</dd></div>
          </dl>
        </div>

        <div className="ops-diag-card">
          <h3>GEMINI API DIAGNOSTICS</h3>
          <dl>
            <div><dt>Provider</dt><dd>{providerDiagnostics?.provider ?? aiProvider}</dd></div>
            <div><dt>API Key Configured</dt><dd>{providerDiagnostics?.configured ? "YES" : "NO"}</dd></div>
            <div><dt>Runtime Environment Verified</dt><dd>{providerDiagnostics?.environment?.runtimeKeyMatchesEnvFile === "Yes" ? "YES" : providerDiagnostics?.environment?.runtimeKeyMatchesEnvFile === "No" ? "NO" : "UNKNOWN"}</dd></div>
            <div><dt>Authentication Method</dt><dd>{providerDiagnostics?.authMethod ?? "x-goog-api-key (Gemini Developer API REST)"}</dd></div>
            <div><dt>Gemini API Endpoint</dt><dd>{providerDiagnostics?.endpoint ?? `https://generativelanguage.googleapis.com/v1beta/models/${providerDiagnostics?.model ?? aiModelLabel}:generateContent`}</dd></div>
            <div><dt>Selected Model</dt><dd>{providerDiagnostics?.model ?? aiModelLabel}</dd></div>
            <div><dt>API Connectivity</dt><dd>{providerDiagnostics?.generateContentPermission === "PASS" ? "Connected" : providerDiagnostics?.generateContentPermission === "FAIL" ? "Disconnected" : "Not Verified"}</dd></div>
            <div><dt>Project Identity</dt><dd>{providerDiagnostics?.environment?.projectIdentityNote ?? "PROJECT IDENTITY COULD NOT BE VERIFIED PROGRAMMATICALLY"}</dd></div>
            <div><dt>Model Discovery</dt><dd>{providerDiagnostics?.modelDiscoveryStatus ?? "NOT_RUN"}</dd></div>
            <div><dt>generateContent Permission</dt><dd>{providerDiagnostics?.generateContentPermission ?? "NOT_RUN"}</dd></div>
            <div><dt>Diagnostic Status</dt><dd>{providerDiagnostics?.diagnosticSummary ?? (providerDiagnostics?.configured ? (aiAvailable ? "GEMINI CONNECTION SUCCESSFUL" : "NOT VERIFIED") : "KEY CONFIGURATION PROBLEM")}</dd></div>
            <div><dt>Last HTTP Status</dt><dd>{providerDiagnostics?.lastStatusCode ?? "—"}</dd></div>
            <div><dt>Actual Error Category</dt><dd>{providerDiagnostics?.lastErrorCategory ?? "NONE"}{providerDiagnostics?.errorReason ? ` (${providerDiagnostics.errorReason})` : ""}</dd></div>
            {providerDiagnostics?.quotaId && <div><dt>Quota Metric / ID</dt><dd>{providerDiagnostics.quotaId}</dd></div>}
            <div><dt>Retry Permitted</dt><dd>{providerDiagnostics?.manualRetryAvailable ? "Yes" : "No"}</dd></div>
            <div><dt>Recovery State</dt><dd>{providerDiagnostics?.generateContentPermission === "PASS" ? "Verified Available" : providerDiagnostics?.lastErrorCategory === "AUTHENTICATION_FAILED" ? "Authentication Failed — Key / API Restriction Required" : providerDiagnostics?.lastErrorCategory ? "Restricted / Unverified" : "Pending Diagnostic Check"}</dd></div>
            {(aiError || providerDiagnostics?.lastMessage) && (
              <div><dt>Actual Error Explanation</dt><dd>{aiError ?? providerDiagnostics?.lastMessage}</dd></div>
            )}
          </dl>
          {onCheckProvider && (
            <div style={{ marginTop: 8 }}>
              <button
                type="button"
                className="ops-btn secondary small"
                disabled={checkingProvider}
                onClick={onCheckProvider}
              >
                {checkingProvider ? "Checking Gemini…" : "Run Provider Diagnostic Check"}
              </button>
            </div>
          )}
        </div>

        <div className="ops-diag-card">
          <h3>Security Gateway</h3>
          <dl>
            <div><dt>Enforcement</dt><dd>Enforced</dd></div>
            <div><dt>Allowed</dt><dd>{allowedCount}</dd></div>
            <div><dt>Denied</dt><dd>{deniedCount}</dd></div>
            <div><dt>Audit Events</dt><dd>{auditCount}</dd></div>
          </dl>
        </div>

        <div className="ops-diag-card">
          <h3>Workflow State</h3>
          <dl>
            <div><dt>Incident ID</dt><dd>{incidentId}</dd></div>
            <div><dt>Status</dt><dd>{workflowState}</dd></div>
            <div><dt>Active Node</dt><dd>{activeNodeLabel}</dd></div>
            <div><dt>Last Update</dt><dd>{fmtTime(lastUpdatedAt)}</dd></div>
          </dl>
        </div>
      </div>
    </section>
  );
}
