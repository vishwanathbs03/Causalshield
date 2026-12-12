import { BadgeCheck, BrainCircuit, ShieldAlert } from "lucide-react";
import "./problem-visual-cards.css";

type ProblemVisualCardsProps = {
  className?: string;
};

/**
 * Six editorial visual cards illustrating the incident detection-to-approval
 * lifecycle, shared between the Home page and Product Overview page.
 */
export function ProblemVisualCards({ className = "" }: ProblemVisualCardsProps) {
  return (
    <div
      className={`cs-problem-cards relative mx-auto grid max-w-6xl grid-cols-1 gap-8 text-left sm:grid-cols-2 lg:grid-cols-3 ${className}`}
    >
      {/* CARD 1: Checkout Failure */}
      <div className="will-change-transform">
        <figure className="group">
          <div className="ov-paper overflow-hidden rounded-md text-ov-ink">
            <div className="flex items-center justify-between border-b border-black/10 px-3 py-2">
              <span className="font-label text-[11px] uppercase text-black/60">
                CUSTOMER CHECKOUT
              </span>
              <span className="flex gap-1" aria-hidden="true">
                <span className="size-1.5 rounded-full bg-black/20" />
                <span className="size-1.5 rounded-full bg-black/20" />
              </span>
            </div>
            <div className="flex items-center gap-2 px-3 py-2">
              <span className="flex size-7 items-center justify-center rounded-full bg-[#DC2626] font-display text-[10px] font-bold text-white">
                500
              </span>
              <span className="font-mono text-xs font-semibold">demostore-checkout</span>
              <span className="ml-auto font-label text-[10px] uppercase text-black/55">
                SYNTHETIC
              </span>
            </div>
            <div className="relative aspect-[4/5] overflow-hidden bg-[#0F172A] p-4 text-white">
              <div className="flex h-full flex-col justify-between transition-transform duration-700 ease-[cubic-bezier(0,0,.2,1)] group-hover:scale-[1.04]">
                <div className="flex items-center justify-between border-b border-white/10 pb-2 font-mono text-[11px] text-white/60">
                  <span>POST /api/demo/customer/checkout</span>
                  <span className="rounded bg-[#FF6A5C]/20 px-1.5 py-0.5 text-[#FF6A5C]">
                    HTTP 500
                  </span>
                </div>
                <div className="space-y-2.5 rounded border border-[#FF6A5C]/40 bg-[#FF6A5C]/10 p-3.5">
                  <p className="font-label text-[10px] font-semibold uppercase text-[#FF6A5C]">
                    Checkout Request Failed
                  </p>
                  <p className="font-display text-xl font-bold uppercase tracking-tight">
                    demostore-checkout
                  </p>
                  <p className="font-mono text-xs text-white/80">
                    Status: <span className="text-[#FF6A5C]">HTTP 500</span>
                  </p>
                  <p className="font-mono text-[11px] text-white/65">
                    Missing runtime payment endpoint key during checkout submission.
                  </p>
                </div>
                <div className="flex items-center justify-between font-mono text-[10px] text-white/50">
                  <span>baseline_captured: true</span>
                  <span>DETECTED</span>
                </div>
              </div>
            </div>
            <p className="px-3 pb-3 pt-2.5 text-sm leading-relaxed">
              Checkout request failed because the{" "}
              <span
                className="rounded-sm px-0.5"
                style={{
                  boxShadow: "inset 0 -3px 0 #FF6A5C",
                  background: "rgba(255,106,92,0.12)",
                }}
              >
                expected configuration key
              </span>{" "}
              was unavailable.
            </p>
          </div>
          <figcaption className="mt-2 flex items-start gap-2 rounded-md border border-ov-line bg-ov-panel px-3 py-2 text-sm text-ov-bone">
            <span
              aria-hidden="true"
              className="mt-1.5 size-2 shrink-0 rotate-45 bg-ov-blocking"
            />
            <span>
              <span className="font-label text-xs uppercase text-ov-blocking">DETECTED </span>
              Checkout request failed because the expected configuration key was unavailable.
            </span>
          </figcaption>
        </figure>
      </div>

      {/* CARD 2: Configuration Mismatch (staggered lg:mt-24) */}
      <div className="will-change-transform lg:mt-24">
        <figure className="group">
          <div className="ov-paper overflow-hidden rounded-md text-ov-ink">
            <div className="flex items-center justify-between border-b border-black/10 px-3 py-2">
              <span className="font-label text-[11px] uppercase text-black/60">
                CONFIGURATION
              </span>
              <span className="flex gap-1" aria-hidden="true">
                <span className="size-1.5 rounded-full bg-black/20" />
                <span className="size-1.5 rounded-full bg-black/20" />
              </span>
            </div>
            <div className="relative aspect-[4/3] overflow-hidden bg-[#111827] p-4 text-white">
              <div className="flex h-full flex-col justify-between transition-transform duration-700 ease-[cubic-bezier(0,0,.2,1)] group-hover:scale-[1.04]">
                <div className="font-mono text-[11px] text-white/55">
                  runtime.env · config diff
                </div>
                <div className="space-y-2 font-mono text-xs">
                  <div className="rounded border border-[#FF6A5C]/40 bg-[#FF6A5C]/15 px-3 py-2">
                    <span className="text-[10px] uppercase text-[#FF6A5C]">Configured</span>
                    <p className="font-semibold text-white">PAYMENT_API_URL</p>
                  </div>
                  <div className="rounded border border-[#3DC48A]/40 bg-[#3DC48A]/15 px-3 py-2">
                    <span className="text-[10px] uppercase text-[#3DC48A]">Expected</span>
                    <p className="font-semibold text-white">PAYMENTS_API_URL</p>
                  </div>
                </div>
                <div className="font-label text-[10px] uppercase text-white/50">
                  Key mismatch in checkout handler
                </div>
              </div>
            </div>
            <div className="p-3.5 text-sm leading-relaxed">
              The configured key does not match the key required by the checkout implementation.
            </div>
          </div>
          <figcaption className="mt-2 flex items-start gap-2 rounded-md border border-ov-line bg-ov-panel px-3 py-2 text-sm text-ov-bone">
            <span
              aria-hidden="true"
              className="mt-1.5 size-2 shrink-0 rotate-45 bg-[#F0A03C]"
            />
            <span>
              <span className="font-label text-xs uppercase text-[#F0A03C]">
                ROOT CAUSE CANDIDATE{" "}
              </span>
              The configured key does not match the key required by the checkout implementation.
            </span>
          </figcaption>
        </figure>
      </div>

      {/* CARD 3: Unauthorized Operation (Security Gateway anchor) */}
      <div id="security" className="will-change-transform scroll-mt-16">
        <figure className="group">
          <div className="ov-paper overflow-hidden rounded-md text-ov-ink">
            <div className="flex items-center justify-between border-b border-black/10 px-3 py-2">
              <span className="font-label text-[11px] uppercase text-black/60">
                SECURITY GATEWAY
              </span>
              <span className="flex gap-1" aria-hidden="true">
                <span className="size-1.5 rounded-full bg-black/20" />
                <span className="size-1.5 rounded-full bg-black/20" />
              </span>
            </div>
            <div className="space-y-0.5 border-b border-black/10 px-4 py-2.5 text-xs">
              <p>
                <span className="text-black/50">Policy</span> Read-only evidence scope
              </p>
              <p>
                <span className="text-black/50">Action</span>{" "}
                <b className="font-mono">blocked_shell_action</b>
              </p>
            </div>
            <div className="relative aspect-[16/9] overflow-hidden bg-[#18121E] p-4 text-white">
              <div className="flex h-full flex-col justify-between transition-transform duration-700 ease-[cubic-bezier(0,0,.2,1)] group-hover:scale-[1.04]">
                <div className="flex items-center justify-between">
                  <ShieldAlert className="size-5 text-[#FF6A5C]" />
                  <span className="rounded bg-[#FF6A5C]/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FF6A5C]">
                    POLICY DENY
                  </span>
                </div>
                <p className="font-mono text-xs text-white/85">
                  blocked_shell_action → denied before execution
                </p>
              </div>
            </div>
            <div className="space-y-2 p-4">
              <p className="font-display text-base font-bold uppercase leading-tight tracking-[-0.02em]">
                An operation outside the{" "}
                <span
                  className="rounded-sm px-0.5"
                  style={{
                    boxShadow: "inset 0 -3px 0 #FF6A5C",
                    background: "rgba(255,106,92,0.12)",
                  }}
                >
                  approved security policy
                </span>{" "}
                is denied before execution.
              </p>
            </div>
          </div>
          <figcaption className="mt-2 flex items-start gap-2 rounded-md border border-ov-line bg-ov-panel px-3 py-2 text-sm text-ov-bone">
            <span
              aria-hidden="true"
              className="mt-1.5 size-2 shrink-0 rotate-45 bg-ov-blocking"
            />
            <span>
              <span className="font-label text-xs uppercase text-ov-blocking">BLOCKED </span>
              An operation outside the approved security policy is denied before execution.
            </span>
          </figcaption>
        </figure>
      </div>

      {/* CARD 4: AI Investigation */}
      <div className="will-change-transform">
        <figure className="group">
          <div className="ov-paper overflow-hidden rounded-md text-ov-ink">
            <div className="flex items-center justify-between border-b border-black/10 px-3 py-2">
              <span className="font-label text-[11px] uppercase text-black/60">
                GEMINI INVESTIGATION
              </span>
              <span className="flex gap-1" aria-hidden="true">
                <span className="size-1.5 rounded-full bg-black/20" />
                <span className="size-1.5 rounded-full bg-black/20" />
              </span>
            </div>
            <div className="flex items-center gap-2 px-3 py-2">
              <span className="flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-[#38BDF8] to-[#3B82F6] text-white">
                <BrainCircuit className="size-3.5" />
              </span>
              <span className="font-mono text-xs font-semibold">gemini-3-flash-preview</span>
            </div>
            <div className="relative aspect-[3/2] overflow-hidden bg-[#0E172A] p-4 text-white">
              <div className="flex h-full flex-col justify-between transition-transform duration-700 ease-[cubic-bezier(0,0,.2,1)] group-hover:scale-[1.04]">
                <div className="flex items-center justify-between font-mono text-[10px] text-[#38BDF8]">
                  <span>APPROVED EVIDENCE BUNDLE</span>
                  <span>REDACTED</span>
                </div>
                <div className="rounded border border-[#38BDF8]/35 bg-[#38BDF8]/10 p-3">
                  <p className="font-display text-sm font-bold uppercase">
                    Evidence-backed hypothesis
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-white/75">
                    Model: gemini-3-flash-preview
                  </p>
                </div>
                <div className="font-mono text-[10px] text-white/55">
                  No answer-leading prompt hints
                </div>
              </div>
            </div>
            <p className="px-3 py-3 text-sm leading-relaxed">
              Gemini investigates{" "}
              <span
                className="rounded-sm px-0.5"
                style={{
                  boxShadow: "inset 0 -3px 0 #74A7F0",
                  background: "rgba(116,167,240,0.12)",
                }}
              >
                approved evidence
              </span>{" "}
              rather than receiving an answer-leading root cause.
            </p>
          </div>
          <figcaption className="mt-2 flex items-start gap-2 rounded-md border border-ov-line bg-ov-panel px-3 py-2 text-sm text-ov-bone">
            <span
              aria-hidden="true"
              className="mt-1.5 size-2 shrink-0 rotate-45 bg-ov-minor"
            />
            <span>
              <span className="font-label text-xs uppercase text-ov-minor">INVESTIGATED </span>
              Gemini investigates approved evidence rather than receiving an answer-leading root
              cause.
            </span>
          </figcaption>
        </figure>
      </div>

      {/* CARD 5: Candidate Verification (staggered lg:mt-8) */}
      <div className="will-change-transform lg:mt-8">
        <figure className="group">
          <div className="ov-paper overflow-hidden rounded-md text-ov-ink">
            <div className="flex items-center justify-between border-b border-black/10 px-3 py-2">
              <span className="font-label text-[11px] uppercase text-black/60">
                INDEPENDENT TEST
              </span>
              <span className="flex gap-1" aria-hidden="true">
                <span className="size-1.5 rounded-full bg-black/20" />
                <span className="size-1.5 rounded-full bg-black/20" />
              </span>
            </div>
            <div className="relative aspect-[3/2] overflow-hidden bg-[#0D1A17] p-4 text-white">
              <div className="flex h-full flex-col justify-between transition-transform duration-700 ease-[cubic-bezier(0,0,.2,1)] group-hover:scale-[1.04]">
                <div className="font-mono text-[10px] uppercase text-white/55">
                  ISOLATED CANDIDATE VERIFICATION
                </div>
                <div className="space-y-2 font-mono text-xs">
                  <div className="flex items-center justify-between rounded border border-[#FF6A5C]/35 bg-[#FF6A5C]/10 px-3 py-2">
                    <span>Original configuration</span>
                    <span className="font-bold text-[#FF6A5C]">HTTP 500</span>
                  </div>
                  <div className="flex items-center justify-between rounded border border-[#3DC48A]/40 bg-[#3DC48A]/15 px-3 py-2">
                    <span>Corrected candidate</span>
                    <span className="font-bold text-[#3DC48A]">HTTP 200</span>
                  </div>
                </div>
                <div className="font-mono text-[10px] text-[#3DC48A]">
                  Protected baseline unchanged
                </div>
              </div>
            </div>
            <div className="space-y-1.5 p-4">
              <p className="font-display text-base font-bold uppercase leading-tight tracking-[-0.02em]">
                Baseline vs Candidate
              </p>
              <p className="text-sm text-black/75">
                Candidate recovery is independently tested without changing the protected baseline.
              </p>
            </div>
          </div>
          <figcaption className="mt-2 flex items-start gap-2 rounded-md border border-ov-line bg-ov-panel px-3 py-2 text-sm text-ov-bone">
            <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rotate-45 bg-ov-ok" />
            <span>
              <span className="font-label text-xs uppercase text-ov-ok">
                VERIFIED IN THE DEMO{" "}
              </span>
              Candidate recovery is independently tested without changing the protected baseline.
            </span>
          </figcaption>
        </figure>
      </div>

      {/* CARD 6: Human Approval */}
      <div className="will-change-transform">
        <figure className="group">
          <div className="ov-paper overflow-hidden rounded-md text-ov-ink">
            <div className="flex items-center justify-between border-b border-black/10 px-3 py-2">
              <span className="font-label text-[11px] uppercase text-black/60">
                HUMAN REVIEW
              </span>
              <span className="flex gap-1" aria-hidden="true">
                <span className="size-1.5 rounded-full bg-black/20" />
                <span className="size-1.5 rounded-full bg-black/20" />
              </span>
            </div>
            <div className="relative aspect-[4/3] overflow-hidden bg-[#141720] p-4 text-white">
              <div className="flex h-full flex-col justify-between transition-transform duration-700 ease-[cubic-bezier(0,0,.2,1)] group-hover:scale-[1.04]">
                <div className="flex items-center justify-between">
                  <BadgeCheck className="size-5 text-[#3DC48A]" />
                  <span className="font-mono text-[10px] text-white/60">HASH-BOUND GATE</span>
                </div>
                <div className="space-y-1.5 font-mono text-xs">
                  <p className="text-[#3DC48A]">Verification: PASS</p>
                  <p className="text-[#FBBF24]">Reviewer decision: REQUIRED</p>
                </div>
                <div className="flex gap-2">
                  <span className="rounded bg-[#3DC48A] px-2.5 py-1 font-display text-[10px] font-bold uppercase text-[#050A14]">
                    Approve
                  </span>
                  <span className="rounded border border-white/25 px-2.5 py-1 font-display text-[10px] font-bold uppercase text-white/80">
                    Reject
                  </span>
                </div>
              </div>
            </div>
            <p className="p-4 text-sm leading-relaxed">
              The exact verified candidate must be{" "}
              <span
                className="rounded-sm px-0.5"
                style={{
                  boxShadow: "inset 0 -3px 0 #3DC48A",
                  background: "rgba(61,196,138,0.12)",
                }}
              >
                reviewed
              </span>{" "}
              before any release decision.
            </p>
          </div>
          <figcaption className="mt-2 flex items-start gap-2 rounded-md border border-ov-line bg-ov-panel px-3 py-2 text-sm text-ov-bone">
            <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rotate-45 bg-ov-ok" />
            <span>
              <span className="font-label text-xs uppercase text-ov-ok">HUMAN CONTROL </span>
              The exact verified candidate must be reviewed before any release decision.
            </span>
          </figcaption>
        </figure>
      </div>
    </div>
  );
}
