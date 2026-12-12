"use client";

import {
  Compass,
  Maximize2,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

type WorkflowToolbarProps = {
  incidentId: string;
  investigating: boolean;
  investigateDisabled: boolean;
  investigateLabel: string;
  resetting: boolean;
  checkoutBusy: boolean;
  zoom: number;
  onInvestigate: () => void;
  onTriggerCheckout: () => void;
  onReset: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
  onResetView: () => void;
};

export function WorkflowToolbar({
  incidentId: _incidentId,
  investigating: _investigating,
  investigateDisabled,
  investigateLabel,
  resetting,
  checkoutBusy,
  zoom,
  onInvestigate,
  onTriggerCheckout,
  onReset,
  onZoomIn,
  onZoomOut,
  onFitView,
  onResetView,
}: WorkflowToolbarProps) {
  return (
    <div className="ops-toolbar" role="toolbar" aria-label="Incident and canvas controls">
      <div className="ops-toolbar-group">
        <span className="ops-toolbar-label">INCIDENT CONTROL</span>
        <button
          type="button"
          className="ops-btn secondary ops-ctrl-btn"
          onClick={onTriggerCheckout}
          disabled={checkoutBusy}
          title="Send synthetic POST /api/demo/customer/checkout"
        >
          {checkoutBusy ? "Sending Checkout…" : "Test Customer Checkout"}
        </button>
        <button
          type="button"
          className="ops-btn primary ops-ctrl-btn"
          onClick={onInvestigate}
          disabled={investigateDisabled}
        >
          <Play size={13} /> {investigateLabel}
        </button>
        <button
          type="button"
          className="ops-btn danger ops-ctrl-btn"
          onClick={onReset}
          disabled={resetting || _investigating}
        >
          <RotateCcw size={13} /> {resetting ? "Resetting…" : "Reset Demo"}
        </button>
      </div>

      <div className="ops-toolbar-group">
        <span className="ops-toolbar-label">CANVAS ({Math.round(zoom * 100)}%)</span>
        <button type="button" className="ops-icon-btn" onClick={onZoomOut} aria-label="Zoom out" title="Zoom out">
          <ZoomOut size={15} />
        </button>
        <button type="button" className="ops-icon-btn" onClick={onZoomIn} aria-label="Zoom in" title="Zoom in">
          <ZoomIn size={15} />
        </button>
        <button type="button" className="ops-icon-btn" onClick={onFitView} aria-label="Fit to screen" title="Fit to screen">
          <Maximize2 size={15} />
        </button>
        <button type="button" className="ops-icon-btn" onClick={onResetView} aria-label="Reset graph view" title="Reset graph view">
          <Compass size={15} />
        </button>
      </div>
    </div>
  );
}
