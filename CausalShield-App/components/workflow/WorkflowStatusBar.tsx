"use client";

import Link from "next/link";
import { ChevronDown, ChevronUp, SlidersHorizontal } from "lucide-react";
import { CausalShieldBrandLink } from "@/components/layout/CausalShieldBrandLink";

type WorkflowStatusBarProps = {
  incidentId: string;
  activeSection: "operations" | "incidents" | "reports";
  onSelectSection: (section: "operations" | "incidents" | "reports") => void;
  diagnosticsOpen: boolean;
  onToggleDiagnostics: () => void;
};

export function WorkflowStatusBar({
  incidentId,
  activeSection,
  onSelectSection,
  diagnosticsOpen,
  onToggleDiagnostics,
}: WorkflowStatusBarProps) {
  return (
    <header className="ops-topbar">
      <CausalShieldBrandLink />

      <nav className="ops-nav" aria-label="Primary navigation">
        <Link className="ops-nav-link" href="/">
          Home
        </Link>
        <button
          type="button"
          className={`ops-nav-btn ${activeSection === "operations" ? "active" : ""}`}
          onClick={() => onSelectSection("operations")}
        >
          Live Operations
        </button>
        <Link className="ops-nav-link" href="/store">
          DemoStore
        </Link>
        <button
          type="button"
          className={`ops-nav-btn ${activeSection === "incidents" ? "active" : ""}`}
          onClick={() => onSelectSection("incidents")}
        >
          Incidents
        </button>
        <button
          type="button"
          className={`ops-nav-btn ${activeSection === "reports" ? "active" : ""}`}
          onClick={() => onSelectSection("reports")}
        >
          Reports
        </button>
      </nav>

      <div className="ops-header-right">
        {incidentId !== "—" && (
          <span className="ops-incident-chip" title="Active incident ID">
            {incidentId}
          </span>
        )}
        <button
          type="button"
          className={`ops-diag-toggle ${diagnosticsOpen ? "active" : ""}`}
          onClick={onToggleDiagnostics}
          aria-expanded={diagnosticsOpen}
        >
          <SlidersHorizontal size={13} />
          <span>System Diagnostics</span>
          {diagnosticsOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
      </div>
    </header>
  );
}
