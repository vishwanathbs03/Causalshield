"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, CreditCard, Headphones, Loader2, ShieldCheck } from "lucide-react";
import { CausalShieldBrandLink } from "@/components/layout/CausalShieldBrandLink";
import "./store.css";

type FaultMode = "normal" | "configuration_mismatch";

type CheckoutResponse = {
  ok: boolean;
  status: number;
  productId: string;
  quantity: number;
  requestId: string;
  eventId: string;
  observedAt: string;
  scenarioVersion: number;
  service: string;
  receipt?: string;
  error?: string;
  incidentId?: string;
  deduplicated?: boolean;
};

type FaultSnapshot = {
  faultMode: FaultMode;
  scenarioVersion: number;
  activeConfigKeys: string[];
  incidentCount: number;
};

const PRODUCT_PRICE = 149;

export default function DemoStorePage() {
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CheckoutResponse | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);

  const [faultState, setFaultState] = useState<FaultSnapshot | null>(null);
  const [faultBusy, setFaultBusy] = useState(false);
  const [faultError, setFaultError] = useState<string | null>(null);

  async function loadFaultState() {
    try {
      const response = await fetch("/api/demo/fault", {
        cache: "no-store",
        headers: { "x-causalshield-operator": "developer" },
      });
      if (response.ok) {
        setFaultState((await response.json()) as FaultSnapshot);
      }
    } catch {
      // Non-fatal if fault state cannot be read on initial load
    }
  }

  useEffect(() => {
    void loadFaultState();
  }, []);

  async function handleMockPayment() {
    setSubmitting(true);
    setRequestError(null);
    try {
      const response = await fetch("/api/demo/customer/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          productId: "wireless-headphones",
          quantity,
        }),
      });
      const payload = (await response.json()) as CheckoutResponse;
      setResult(payload);
      await loadFaultState();
    } catch {
      setRequestError("Unable to reach the DemoStore checkout server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleFaultChange(nextFault: FaultMode) {
    setFaultBusy(true);
    setFaultError(null);
    try {
      const response = await fetch("/api/demo/fault", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-causalshield-operator": "developer",
        },
        body: JSON.stringify({ fault: nextFault }),
      });
      const payload = (await response.json()) as FaultSnapshot & { error?: string };
      if (!response.ok) {
        setFaultError(payload.error || "Unable to update fault state.");
        return;
      }
      setFaultState(payload);
    } catch {
      setFaultError("Failed to reach fault selector endpoint.");
    } finally {
      setFaultBusy(false);
    }
  }

  const totalPrice = (PRODUCT_PRICE * quantity).toFixed(2);

  return (
    <div className="store-shell">
      <header className="store-header">
        <div className="store-header-inner">
          <CausalShieldBrandLink />
          <nav className="store-nav" aria-label="Primary navigation">
            <Link className="nav-link" href="/">
              Home
            </Link>
            <Link className="nav-link" href="/operations">
              Live Operations
            </Link>
            <Link className="nav-link active" href="/store" aria-current="page">
              DemoStore
            </Link>
            <Link className="nav-link" href="/operations?section=incidents">
              Incidents
            </Link>
            <Link className="nav-link" href="/operations?section=reports">
              Reports
            </Link>
            <span className="synthetic-pill">CausalShield DemoStore · Synthetic Demo</span>
          </nav>
        </div>
      </header>

      <main className="store-main">
        <section className="store-grid" aria-label="Customer storefront and checkout result">
          <article className="card product-card">
            <div className="product-visual" aria-label="Wireless Headphones product illustration">
              <Headphones size={84} strokeWidth={1.6} />
            </div>
            <div className="product-info">
              <span className="product-badge">In Stock · Synthetic SKU</span>
              <h1>Wireless Headphones</h1>
              <p className="product-desc">
                Active noise-cancelling studio headphones with 30-hour battery life. Used in CausalShield AI to demonstrate live customer checkout failure detection.
              </p>
              <div className="price-row">
                <span className="price-value">${totalPrice}</span>
                <span className="price-note">(${PRODUCT_PRICE}.00 each · synthetic USD)</span>
              </div>

              <div className="checkout-controls">
                <div className="qty-control">
                  <label htmlFor="quantity-select">Qty</label>
                  <select
                    id="quantity-select"
                    value={quantity}
                    onChange={(event) => setQuantity(Number(event.target.value))}
                    disabled={submitting}
                  >
                    {[1, 2, 3, 4, 5].map((value) => (
                      <option key={value} value={value}>{value}</option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  className="pay-button"
                  onClick={() => void handleMockPayment()}
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 size={16} /> Processing Mock Payment…
                    </>
                  ) : (
                    <>
                      <CreditCard size={16} /> Mock Payment
                    </>
                  )}
                </button>
              </div>

              <p className="synthetic-notice">
                No card numbers, UPI IDs, or real payment gateways are used. Clicking Mock Payment sends a real local HTTP POST to <code>/api/demo/customer/checkout</code>.
              </p>
            </div>
          </article>

          <section className="card result-card" aria-label="Checkout response" aria-live="polite">
            <h2>Checkout Result</h2>

            {submitting && (
              <div className="result-box loading">
                <div className="result-header">
                  <strong>Sending checkout request…</strong>
                </div>
                <p className="result-message">Waiting for authoritative server response from <code>/api/demo/customer/checkout</code>.</p>
              </div>
            )}

            {!submitting && requestError && (
              <div className="result-box error">
                <div className="result-header">
                  <strong>Network Error</strong>
                </div>
                <p className="result-message">{requestError}</p>
              </div>
            )}

            {!submitting && !requestError && !result && (
              <div className="result-empty">
                Click <strong>Mock Payment</strong> to execute a real checkout request and inspect the server response.
              </div>
            )}

            {!submitting && !requestError && result && (
              <div className={`result-box ${result.ok ? "success" : "error"}`}>
                <div className="result-header">
                  <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    {result.ok ? <CheckCircle2 size={18} color="#46C982" /> : <AlertTriangle size={18} color="#EF5962" />}
                    {result.ok ? "Checkout Succeeded" : "Checkout Failed — Incident Detected"}
                  </strong>
                  <span className={`status-badge ${result.status === 200 ? "http-200" : "http-500"}`}>
                    HTTP {result.status}
                  </span>
                </div>

                <p className="result-message">
                  {result.ok
                    ? `Order confirmed for ${result.quantity} × Wireless Headphones (receipt: ${result.receipt}).`
                    : result.error || "Checkout failed with an unexpected server error."}
                </p>

                <dl className="result-meta">
                  <div className="result-meta-row">
                    <dt>HTTP Status</dt>
                    <dd>{result.status}</dd>
                  </div>
                  <div className="result-meta-row">
                    <dt>Request ID</dt>
                    <dd>{result.requestId}</dd>
                  </div>
                  <div className="result-meta-row">
                    <dt>Event ID</dt>
                    <dd>{result.eventId}</dd>
                  </div>
                  <div className="result-meta-row">
                    <dt>Service</dt>
                    <dd>{result.service}</dd>
                  </div>
                  <div className="result-meta-row">
                    <dt>Scenario Version</dt>
                    <dd>v{result.scenarioVersion}</dd>
                  </div>
                  {result.incidentId && (
                    <div className="result-meta-row">
                      <dt>Incident ID</dt>
                      <dd>{result.incidentId}{result.deduplicated ? " (deduplicated)" : " (new)"}</dd>
                    </div>
                  )}
                </dl>

                <Link className="dashboard-cta" href="/operations">
                  <ShieldCheck size={16} />
                  {result.incidentId ? `View Incident ${result.incidentId} on Dashboard` : "Open CausalShield Dashboard"}
                </Link>
              </div>
            )}
          </section>
        </section>

        <section className="card dev-panel" aria-label="Developer-only fault selector">
          <div className="dev-panel-head">
            <strong style={{ fontSize: 15 }}>Developer Fault Controls</strong>
            <span className="dev-tag">Developer-Only · Local Synthetic Demo</span>
          </div>
          <p>
            Switches the disposable DemoStore configuration between <code>normal</code> (<code>PAYMENTS_API_URL</code>) and <code>configuration_mismatch</code> (<code>PAYMENT_API_URL</code>). Original <code>demo/config.*.json</code> fixtures remain untouched.
          </p>
          <div className="fault-buttons">
            <button
              type="button"
              className={`fault-btn ${faultState?.faultMode === "normal" ? "active-normal" : ""}`}
              onClick={() => void handleFaultChange("normal")}
              disabled={faultBusy}
            >
              Normal (HTTP 200)
            </button>
            <button
              type="button"
              className={`fault-btn ${faultState?.faultMode === "configuration_mismatch" ? "active-fault" : ""}`}
              onClick={() => void handleFaultChange("configuration_mismatch")}
              disabled={faultBusy}
            >
              Configuration Mismatch (HTTP 500)
            </button>
          </div>
          {faultError && <p style={{ color: "#b91c1c", marginTop: 10, marginBottom: 0 }}>{faultError}</p>}
          <div className="fault-status">
            Active fault: <strong>{faultState?.faultMode ?? "loading…"}</strong> · Scenario version: <strong>v{faultState?.scenarioVersion ?? "—"}</strong> · Active keys: <strong>{faultState?.activeConfigKeys.join(", ") ?? "—"}</strong>
          </div>
        </section>
      </main>
    </div>
  );
}
