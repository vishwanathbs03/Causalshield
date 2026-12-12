"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  ClipboardCheck,
  Menu,
  ServerCog,
  ShieldCheck,
  Terminal,
  Wrench,
  X,
} from "lucide-react";
import { ProblemVisualCards } from "@/components/shared/ProblemVisualCards";

function CausalShieldMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M32 4L54 12.5V30.5C54 44.2 44.6 55.6 32 60C19.4 55.6 10 44.2 10 30.5V12.5L32 4Z"
        fill="#091321"
        stroke="#38BDF8"
        strokeWidth="3.6"
      />
      <path
        d="M23 32.5L29.2 38.5L42 24.5"
        stroke="#34D399"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="17" r="3" fill="#3B82F6" />
      <circle cx="21" cy="24" r="2.5" fill="#38BDF8" />
      <circle cx="43" cy="24" r="2.5" fill="#38BDF8" />
    </svg>
  );
}

const TICKER_ITEMS = [
  { label: "INCIDENT DETECTED", detail: "demostore-checkout · HTTP 500", dot: "bg-ov-blocking" },
  { label: "EVIDENCE COLLECTED", detail: "logs, config & code", dot: "bg-[#38BDF8]" },
  { label: "SECURITY GATEWAY ENFORCED", detail: "redaction & policy active", dot: "bg-[#3B82F6]" },
  { label: "GEMINI INVESTIGATION", detail: "gemini-3-flash-preview", dot: "bg-[#38BDF8]" },
  { label: "HYPOTHESIS SUPPORTED", detail: "key mismatch isolated", dot: "bg-ov-ok" },
  { label: "EVIDENCE GRAPH VALIDATED", detail: "claims linked to sources", dot: "bg-[#38BDF8]" },
  { label: "REMEDIATION PROPOSED", detail: "typed candidate patch", dot: "bg-[#FBBF24]" },
  { label: "INDEPENDENT VERIFICATION", detail: "9 / 9 checks passed", dot: "bg-ov-ok" },
  { label: "HUMAN APPROVAL REQUIRED", detail: "reviewer sign-off gate", dot: "bg-[#FBBF24]" },
  { label: "AUDIT TRAIL RECORDED", detail: "tamper-evident chain", dot: "bg-ov-ok" },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: "Step 1 of 6 · Incident Detection",
    title: "Detect the failure",
    description:
      "CausalShield monitors the synthetic DemoStore checkout, identifies HTTP failures, creates an incident and captures its baseline.",
    href: "/store",
    cta: "Open DemoStore",
    delay: "0ms",
  },
  {
    step: "Step 2 of 6 · Evidence & Security",
    title: "Collect and protect evidence",
    description:
      "Customer events, configuration and source-code evidence are collected through a permission-controlled Security Gateway. Sensitive information is redacted.",
    href: "/?section=audit",
    cta: "Security Gateway",
    delay: "70ms",
  },
  {
    step: "Step 3 of 6 · AI Investigation",
    title: "Investigate with Gemini",
    description:
      "Google Gemini analyses the approved evidence, develops a possible root cause and returns a structured investigation result.",
    href: "/?section=investigation",
    cta: "AI Investigation",
    delay: "140ms",
  },
  {
    step: "Step 4 of 6 · Validation & Explanation",
    title: "Validate every explanation",
    description:
      "CausalShield checks hypothesis references and connects the evidence through an explainable Evidence Graph.",
    href: "/?section=investigation",
    cta: "Evidence Graph",
    delay: "210ms",
  },
  {
    step: "Step 5 of 6 · Controlled Recovery",
    title: "Propose and independently test",
    description:
      "A typed remediation proposal creates a separate candidate. Independent checks verify the correction and protect the original baseline.",
    href: "/?section=verification",
    cta: "Verification",
    delay: "280ms",
  },
  {
    step: "Step 6 of 6 · Human Decision",
    title: "Review and record",
    description:
      "An authorized human reviewer approves or rejects the exact verified candidate. CausalShield generates an auditable incident report.",
    href: "/?section=reports",
    cta: "Incident Reports",
    delay: "350ms",
  },
];

const AUDIENCE_ROLES = [
  {
    role: "Site Reliability Engineers",
    subtitle: "Service telemetry & triage",
    description:
      "Investigate service failures with connected evidence, incident context and clear recovery status.",
    opens: "Incidents",
    href: "/?section=incidents",
    cta: "Explore Incidents",
    icon: Activity,
    delay: "0ms",
  },
  {
    role: "Backend Engineers",
    subtitle: "Config & candidate isolation",
    description:
      "Identify configuration and application issues, then test corrections in an isolated candidate.",
    opens: "Remediation",
    href: "/?section=remediation",
    cta: "Inspect Remediation",
    icon: ServerCog,
    delay: "80ms",
  },
  {
    role: "Security Engineers",
    subtitle: "Policy & redaction audit",
    description:
      "Control agent permissions, inspect denied operations, enforce redaction and maintain audit records.",
    opens: "Audit Trail",
    href: "/?section=audit",
    cta: "Inspect Security Audit",
    icon: ShieldCheck,
    delay: "160ms",
  },
  {
    role: "Incident Responders",
    subtitle: "End-to-end lifecycle",
    description:
      "Understand the incident lifecycle from initial failure through verification, approval and reporting.",
    opens: "Live Operations",
    href: "/operations",
    cta: "Open Live Operations",
    icon: Wrench,
    delay: "240ms",
  },
  {
    role: "Engineering Leads",
    subtitle: "Evidence & release sign-off",
    description:
      "Review evidence, independent test results and human approval records before release decisions.",
    opens: "Reports",
    href: "/?section=reports",
    cta: "View Reports",
    icon: ClipboardCheck,
    delay: "320ms",
  },
];

export function OverviewClient() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>(".ov-reveal"));
    if (nodes.length === 0) return;

    if (typeof IntersectionObserver === "undefined") {
      nodes.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const viewportH = window.innerHeight || 900;
    nodes.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < viewportH * 0.92) {
        el.classList.add("is-visible");
      } else {
        el.classList.add("ov-reveal-pending");
      }
    });

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.remove("ov-reveal-pending");
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    nodes.forEach((el) => {
      if (!el.classList.contains("is-visible")) {
        observer.observe(el);
      }
    });

    return () => observer.disconnect();
  }, []);

  return (
    <div className="cs-overview-root bg-ov-carbon text-ov-bone">
      {/* SECTION 1: FULL-SCREEN HERO */}
      <header className="relative flex min-h-[100svh] flex-col overflow-hidden">
        <div
          aria-hidden="true"
          className="ov-guides ov-contours pointer-events-none absolute inset-0"
        />

        {/* Navigation */}
        <nav
          aria-label="Overview Primary Navigation"
          className="relative z-20 flex items-center justify-between gap-2 px-4 py-4 sm:px-8 sm:py-5"
        >
          <Link href="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap">
            <CausalShieldMark className="size-7 shrink-0 sm:size-8" />
            <span className="font-display text-sm font-bold uppercase tracking-tight sm:text-xl">
              CAUSALSHIELD AI
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-4 lg:gap-7">
            <a
              href="#how-it-works"
              className="hidden font-display text-sm font-bold uppercase tracking-[-0.02em] text-ov-bone/70 transition-colors hover:text-ov-bone lg:block"
            >
              How It Works
            </a>
            <a
              href="#technology"
              className="hidden font-display text-sm font-bold uppercase tracking-[-0.02em] text-ov-bone/70 transition-colors hover:text-ov-bone lg:block"
            >
              Technology
            </a>
            <a
              href="#security"
              className="hidden font-display text-sm font-bold uppercase tracking-[-0.02em] text-ov-bone/70 transition-colors hover:text-ov-bone lg:block"
            >
              Security
            </a>
            <Link
              href="/operations"
              className="hidden font-display text-sm font-bold uppercase tracking-[-0.02em] text-ov-bone/70 transition-colors hover:text-ov-bone lg:block"
            >
              Live Operations
            </Link>
            <Link
              href="/operations"
              className="group inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-ov-bone px-3 py-1.5 font-display text-[11px] font-bold uppercase tracking-wide text-ov-carbon transition-colors hover:bg-[#38BDF8] hover:text-[#050A14] sm:gap-1.5 sm:px-4 sm:py-2 sm:text-xs"
            >
              <span className="sm:hidden">Dashboard</span>
              <span className="hidden sm:inline">Explore Dashboard</span>
              <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/5 text-ov-bone sm:size-9 lg:hidden"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>
          </div>
        </nav>

        {/* Mobile / Tablet Nav Drawer */}
        {mobileMenuOpen && (
          <div className="relative z-20 mx-4 mb-4 rounded-xl border border-white/15 bg-[#111318]/95 p-4 backdrop-blur-md sm:mx-8 lg:hidden">
            <div className="flex flex-col gap-3">
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="font-display text-sm font-bold uppercase tracking-wide text-ov-bone/85 hover:text-ov-bone"
              >
                How It Works
              </a>
              <a
                href="#technology"
                onClick={() => setMobileMenuOpen(false)}
                className="font-display text-sm font-bold uppercase tracking-wide text-ov-bone/85 hover:text-ov-bone"
              >
                Technology
              </a>
              <a
                href="#security"
                onClick={() => setMobileMenuOpen(false)}
                className="font-display text-sm font-bold uppercase tracking-wide text-ov-bone/85 hover:text-ov-bone"
              >
                Security
              </a>
              <Link
                href="/operations"
                onClick={() => setMobileMenuOpen(false)}
                className="font-display text-sm font-bold uppercase tracking-wide text-[#38BDF8]"
              >
                Live Operations ↗
              </Link>
            </div>
          </div>
        )}

        {/* Two-Column Hero Content */}
        <div className="relative z-10 grid flex-1 items-center gap-10 px-5 pb-8 pt-4 sm:px-8 lg:grid-cols-[1.2fr_1fr]">
          <div className="space-y-5">
            <p className="font-label text-xs font-semibold uppercase tracking-wider text-ov-bone/65">
              INTELLIGENT INCIDENT RESPONSE
            </p>
            <h1 className="font-display text-[clamp(2.25rem,5.1vw,4.9rem)] font-bold uppercase leading-[0.93] tracking-[-0.03em]">
              <span className="block">AI INVESTIGATES</span>
              <span className="block text-ov-blocking">THE FAILURE.</span>
              <span className="ov-swap-in block text-ov-ok">
                <span className="ov-strike-bg">EVIDENCE PROVES</span> THE FIX.
              </span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-ov-bone/80 sm:text-lg">
              CausalShield AI detects application failures, investigates their root causes using
              evidence, tests proposed corrections independently, and keeps the final decision under
              human control.
            </p>
            <p className="font-mono text-xs text-ov-bone/65">
              Evidence-first. Security-enforced. Human-approved.
            </p>
          </div>

          {/* Right Product Demonstration Artwork */}
          <div className="relative mx-auto w-full max-w-[330px] sm:max-w-[390px]">
            <span
              aria-hidden="true"
              className="absolute -top-[40vh] left-[51.5%] h-[40vh] w-px bg-gradient-to-b from-transparent to-[#38BDF8]/70"
            />
            <figure className="relative overflow-hidden rounded-md border border-white/15 bg-[#10131a] p-4 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)] sm:p-5">
              {/* Top synthetic label */}
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <span className="font-label text-[10px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                  REPRESENTATIVE SYNTHETIC DEMONSTRATION
                </span>
                <span className="size-2 rounded-full bg-ov-ok" aria-hidden="true" />
              </div>

              {/* Layered Investigation Panels */}
              <div className="mt-3.5 space-y-2.5 font-mono text-xs">
                {/* Panel 1: Incident Detected */}
                <div className="rounded border border-[#ff6a5c]/35 bg-[#ff6a5c]/10 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-[10px] font-semibold uppercase text-ov-blocking">
                      INCIDENT DETECTED
                    </span>
                    <span className="rounded bg-[#ff6a5c]/20 px-1.5 py-0.5 text-[10px] font-semibold text-ov-blocking">
                      HTTP 500
                    </span>
                  </div>
                  <div className="mt-1.5 space-y-0.5 text-[11px] text-ov-bone/90">
                    <p>
                      <span className="text-ov-bone/55">Service:</span> demostore-checkout
                    </p>
                    <p>
                      <span className="text-ov-bone/55">HTTP Status:</span> 500
                    </p>
                  </div>
                </div>

                {/* Panel 2: Root Cause */}
                <div className="relative rounded border border-white/12 bg-white/[0.03] p-3">
                  <span className="font-label text-[10px] font-semibold uppercase text-[#38BDF8]">
                    ROOT CAUSE
                  </span>
                  <p className="mt-1 font-display text-xs font-bold uppercase tracking-tight text-ov-bone">
                    Configuration Key Mismatch
                  </p>
                  <div className="mt-1.5 space-y-1 text-[11px]">
                    <p className="text-ov-ok">
                      <span className="text-ov-bone/55">Expected:</span> PAYMENTS_API_URL
                    </p>
                    <p className="text-ov-blocking">
                      <span className="text-ov-bone/55">Found:</span> PAYMENT_API_URL
                    </p>
                  </div>
                  <div
                    aria-hidden="true"
                    className="ov-box-in pointer-events-none absolute inset-1 rounded border border-dashed border-[#38BDF8]/70"
                  />
                </div>

                {/* Panel 3: Verification */}
                <div className="rounded border border-[#3dc48a]/35 bg-[#3dc48a]/10 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-[10px] font-semibold uppercase text-ov-ok">
                      VERIFICATION
                    </span>
                    <span className="text-[11px] font-semibold text-ov-ok">PASS</span>
                  </div>
                  <p className="mt-1 text-[12px] font-semibold text-ov-bone">
                    9/9 Checks Passed
                  </p>
                </div>

                {/* Panel 4: Final Status */}
                <div className="rounded border border-[#FBBF24]/40 bg-[#FBBF24]/10 p-3">
                  <span className="font-label text-[10px] font-semibold uppercase text-[#FBBF24]">
                    FINAL STATUS
                  </span>
                  <p className="mt-1 font-display text-xs font-bold uppercase tracking-tight text-ov-bone">
                    VERIFIED – HUMAN APPROVAL REQUIRED
                  </p>
                </div>
              </div>

              {/* Animated Scan Beam */}
              <div
                aria-hidden="true"
                className="ov-scan-y pointer-events-none absolute inset-x-0 h-14 bg-gradient-to-b from-transparent via-[#38BDF8]/25 to-transparent"
              />
            </figure>

            {/* Floating Paper Finding Callout */}
            <div className="ov-finding-pop ov-paper absolute -right-2 -bottom-4 max-w-[205px] rounded-lg p-3 text-xs sm:-right-16 sm:bottom-auto sm:top-[22%]">
              <p className="font-label text-[11px] font-semibold uppercase text-[#0E4D8B]">
                EVIDENCE GRAPH · LINKED
              </p>
              <p className="mt-1 font-semibold leading-snug text-ov-ink">
                Candidate isolated. Baseline protected. Awaiting human sign-off.
              </p>
            </div>

            <span className="font-label absolute -left-3 top-1/2 -translate-x-full -rotate-90 text-[10px] font-semibold uppercase text-ov-bone/50 max-lg:hidden">
              Evidence-backed
            </span>
          </div>
        </div>

        {/* Bottom Hero Strip */}
        <div className="relative z-10 flex items-end justify-between gap-6 px-5 pb-6 sm:px-8">
          <p className="max-w-3xl font-display text-lg font-bold uppercase leading-tight tracking-tight text-ov-bone/90 sm:text-2xl">
            Autonomous Intelligence. Verified Recovery. Human Control.
          </p>
          <a
            href="#problem"
            className="font-label hidden shrink-0 items-center gap-1 text-xs font-semibold uppercase text-ov-bone/70 transition-colors hover:text-ov-bone sm:inline-flex"
          >
            Scroll down <ArrowDown className="size-3.5" />
          </a>
        </div>
      </header>

      {/* SECTION 2: MOVING TICKER */}
      <div
        className="overflow-hidden border-y border-ov-line bg-ov-panel py-3 text-ov-bone"
        aria-label="Representative synthetic workflow stages"
      >
        <div className="ov-marquee flex w-max gap-10 whitespace-nowrap">
          {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
            <span
              key={`${item.label}-${idx}`}
              className="flex items-center gap-3 font-display text-lg font-bold uppercase tracking-tight"
            >
              <span className={`size-2 rotate-45 ${item.dot}`} aria-hidden="true" />
              {item.label}
              <span className="font-label text-sm font-semibold text-white/55">
                {item.detail}
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* SECTION 3: THE PROBLEM */}
      <section
        id="problem"
        className="ov-guides-dark relative overflow-hidden bg-ov-carbon px-5 pb-16 pt-24 text-white sm:px-8 sm:pb-24 sm:pt-32"
      >
        <div
          className="ov-reveal relative z-10 mx-auto max-w-5xl text-center"
          style={{ transitionDelay: "0ms" }}
        >
          <p className="font-label text-xs font-semibold uppercase text-white/55">THE PROBLEM</p>
          <h2 className="mt-3 font-display text-[clamp(2rem,5vw,4.2rem)] font-bold uppercase leading-[0.95] tracking-[-0.02em]">
            SOFTWARE FAILURES ARE EASY TO DETECT. SAFE RECOVERY IS THE HARD PART.
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-white/70">
            An application fails. Engineers search through logs, configuration and source code. AI
            can suggest a fix, but suggestions alone do not prove that a correction is safe.
          </p>
        </div>

        <ProblemVisualCards className="mt-20" />
      </section>

      {/* SECTION 4: HOW IT WORKS */}
      <section id="how-it-works" className="ov-guides relative scroll-mt-8 px-5 py-24 sm:px-8 sm:py-32">
        <div className="ov-reveal mx-auto max-w-6xl" style={{ transitionDelay: "0ms" }}>
          <p className="font-label text-xs font-semibold uppercase text-ov-bone/60">HOW IT WORKS</p>
          <h2 className="mt-3 max-w-4xl font-display text-[clamp(2rem,5vw,4.2rem)] font-bold uppercase leading-[0.95] tracking-[-0.02em]">
            FROM INCIDENT DETECTION TO{" "}
            <span className="text-ov-iris">VERIFIED</span>, HUMAN-CONTROLLED RECOVERY.
          </h2>
        </div>

        <ol className="mx-auto mt-14 grid max-w-6xl gap-px overflow-hidden rounded-xl bg-ov-line sm:grid-cols-2 lg:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <li
              key={item.step}
              className="ov-reveal group flex flex-col justify-between bg-ov-panel p-6 transition-colors duration-300 hover:bg-ov-bone hover:text-ov-carbon"
              style={{ transitionDelay: item.delay }}
            >
              <div>
                <span className="font-label text-xs font-semibold uppercase text-ov-bone/45 group-hover:text-ov-carbon/60">
                  {item.step}
                </span>
                <h3 className="mt-2 font-display text-xl font-bold uppercase tracking-tight">
                  {item.title}
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-ov-bone/70 group-hover:text-ov-carbon/75">
                  {item.description}
                </p>
              </div>
              <div className="mt-5 pt-2">
                <Link
                  href={item.href}
                  className="inline-flex items-center gap-1.5 font-label text-xs font-semibold uppercase text-[#38BDF8] transition-colors group-hover:text-[#0E4D8B]"
                >
                  {item.cta} <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* SECTION 5: TESTED, NOT CLAIMED */}
      <section
        id="technology"
        className="bg-ov-accent-brand relative scroll-mt-8 overflow-hidden px-5 py-24 text-white sm:px-8"
      >
        <div aria-hidden="true" className="ov-guides-dark pointer-events-none absolute inset-0" />
        <div
          className="ov-reveal relative mx-auto grid max-w-6xl items-end gap-10 lg:grid-cols-[1.1fr_1fr]"
          style={{ transitionDelay: "0ms" }}
        >
          <div>
            <p className="font-label text-xs font-semibold uppercase text-white/75">
              TESTED, NOT CLAIMED
            </p>
            <h2 className="mt-3 font-display text-[clamp(2rem,5vw,4rem)] font-bold uppercase leading-[0.95] tracking-[-0.02em]">
              EVERY CORRECTION MUST PROVE ITSELF BEFORE HUMAN APPROVAL.
            </h2>
            <p className="mt-4 max-w-xl text-white/85">
              CausalShield combines automated checks, evidence-based investigation, candidate
              integrity and human review. Its recovery workflow is designed to reject unsafe or
              unsupported changes instead of blindly trusting AI output.
            </p>
            <p className="mt-3 font-mono text-xs text-white/75">
              Engineering verification snapshot – 12 December 2026.
            </p>
            <Link
              href="/operations"
              className="group mt-6 inline-flex items-center gap-2 border-b-2 border-white pb-1 font-display text-sm font-bold uppercase tracking-wide"
            >
              Explore the verification workflow
              <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </div>

          <div className="space-y-5">
            <div>
              <div className="flex justify-between font-display text-sm font-bold uppercase">
                <span>Integrated automated tests</span>
                <span className="tabular-nums">86 / 86 PASSED</span>
              </div>
              <div className="mt-2 h-4 overflow-hidden rounded-full bg-white/15">
                <div className="h-full w-full rounded-full bg-[#34D399]" />
              </div>
              <p className="mt-1 font-label text-[11px] uppercase text-white/70">
                Automated integration suite.
              </p>
            </div>

            <div>
              <div className="flex justify-between font-display text-sm font-bold uppercase">
                <span>Independent candidate verification</span>
                <span className="tabular-nums">9 / 9 CHECKS PASSED</span>
              </div>
              <div className="mt-2 h-4 overflow-hidden rounded-full bg-white/15">
                <div className="h-full w-full rounded-full bg-[#38BDF8]" />
              </div>
              <p className="mt-1 font-label text-[11px] uppercase text-white/70">
                Named candidate verification checks.
              </p>
            </div>

            <div>
              <div className="flex justify-between font-display text-sm font-bold uppercase">
                <span>Production build</span>
                <span className="tabular-nums">28 ROUTES BUILT</span>
              </div>
              <div className="mt-2 h-4 overflow-hidden rounded-full bg-white/15">
                <div className="h-full w-full rounded-full bg-white" />
              </div>
              <p className="mt-1 font-label text-[11px] uppercase text-white/70">
                Application production routes.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6: BUILT FOR CONTROLLED INCIDENT RESPONSE */}
      <main
        id="roles"
        className="scroll-mt-4 border-t border-ov-line bg-ov-panel px-5 py-24 text-white sm:px-8"
      >
        <div className="ov-reveal mx-auto max-w-6xl" style={{ transitionDelay: "0ms" }}>
          <p className="font-label text-xs font-semibold uppercase text-white/55">
            BUILT FOR CONTROLLED INCIDENT RESPONSE
          </p>
          <h2 className="mt-3 font-display text-[clamp(2rem,5vw,4.2rem)] font-bold uppercase leading-[0.95] tracking-[-0.02em]">
            FOR THE PEOPLE RESPONSIBLE WHEN SOFTWARE FAILS.
          </h2>
          <p className="mt-3 max-w-2xl text-white/70">
            CausalShield brings technical investigation, security enforcement, verification and
            human decisions into one traceable workflow.
          </p>
        </div>

        <ul className="mx-auto mt-12 grid max-w-6xl gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {AUDIENCE_ROLES.map((item) => {
            const Icon = item.icon;
            return (
              <li
                key={item.role}
                className="ov-reveal group flex flex-col justify-between gap-6 rounded-xl border border-white/15 bg-white/[0.03] p-5 transition-all duration-500 hover:-translate-y-1 hover:border-white/40 hover:bg-white/[0.07]"
                style={{ transitionDelay: item.delay }}
              >
                <div className="space-y-3">
                  <span className="inline-flex size-10 items-center justify-center rounded-lg bg-white/10 text-white transition-colors duration-300 group-hover:bg-[#0E4D8B]">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-xl font-bold uppercase tracking-tight">
                    {item.role}
                  </h3>
                  <p className="font-label text-[11px] font-semibold uppercase text-white/50">
                    {item.subtitle}
                  </p>
                  <p className="text-[15px] leading-relaxed text-white/80">{item.description}</p>
                </div>

                <div className="space-y-3">
                  <p className="font-label flex items-center gap-1 text-[11px] font-semibold uppercase text-white/50">
                    Opens <ArrowRight className="size-3" aria-hidden="true" /> {item.opens}
                  </p>
                  <Link
                    href={item.href}
                    className="relative isolate inline-flex h-auto min-h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-md bg-ov-bone px-4 py-2 text-center font-display text-xs font-bold uppercase leading-tight tracking-wide text-ov-carbon transition-[color,transform,box-shadow] duration-300 before:absolute before:inset-0 before:-z-10 before:origin-left before:scale-x-0 before:bg-[#0E4D8B] before:transition-transform before:duration-300 before:ease-out hover:text-white hover:before:scale-x-100 active:scale-[0.97]"
                  >
                    {item.cta}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </main>

      {/* SECTION 7: FINAL CALL TO ACTION */}
      <section className="relative overflow-hidden bg-ov-ink px-5 text-white sm:px-8">
        <div className="ov-reveal relative mx-auto flex max-w-6xl flex-col items-center border-t border-white/15 pb-20 pt-24 text-center">
          <div className="ov-plumb-swing mb-8" style={{ transformOrigin: "50% 0%" }}>
            <CausalShieldMark className="size-16" />
          </div>
          <p className="font-display text-[clamp(2.1rem,5.8vw,4.8rem)] font-bold uppercase leading-[0.9] tracking-[-0.03em]">
            AI CAN SUGGEST A FIX. EVIDENCE MUST PROVE IT.
          </p>
          <p className="mt-4 max-w-xl text-base text-white/70 sm:text-lg">
            Investigate with evidence. Verify independently. Keep humans in control.
          </p>
          <Link
            href="/operations"
            className="mt-7 font-display text-[clamp(1.35rem,3.2vw,2.4rem)] font-bold uppercase underline decoration-[3px] underline-offset-[10px] transition-colors hover:text-[#38BDF8]"
          >
            Explore CausalShield AI
          </Link>
        </div>
      </section>

      {/* SECTION 8: FOOTER */}
      <footer className="bg-ov-ink px-5 pb-10 text-white sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-6">
          <div className="flex flex-col gap-1">
            <span className="font-display text-sm font-bold uppercase tracking-tight text-white">
              CAUSALSHIELD AI
            </span>
            <span className="font-label text-xs font-semibold uppercase text-white/50">
              Autonomous Intelligence. Verified Recovery. Human Control.
            </span>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Link
              href="/overview"
              className="font-label text-xs font-semibold uppercase text-white/75 hover:text-white"
            >
              Overview
            </Link>
            <Link
              href="/operations"
              className="font-label text-xs font-semibold uppercase text-white/75 hover:text-white"
            >
              Live Operations
            </Link>
            <Link
              href="/store"
              className="font-label text-xs font-semibold uppercase text-white/75 hover:text-white"
            >
              DemoStore
            </Link>
            <Link
              href="/operations?section=incidents"
              className="font-label text-xs font-semibold uppercase text-white/75 hover:text-white"
            >
              Incidents
            </Link>
            <Link
              href="/operations?section=reports"
              className="font-label text-xs font-semibold uppercase text-white/75 hover:text-white"
            >
              Reports
            </Link>
            <Link
              href="/operations?diagnostics=1"
              className="font-label text-xs font-semibold uppercase text-white/75 hover:text-white"
            >
              System Diagnostics
            </Link>
          </div>

          <div className="flex w-full items-center justify-between gap-3 border-t border-white/10 pt-4">
            <span className="font-label text-xs font-semibold uppercase text-white/50">
              CausalShield AI is demonstrated in a controlled synthetic environment. No real
              payments or production deployment are performed.
            </span>
            <Terminal className="hidden size-4 shrink-0 text-white/35 sm:block" aria-hidden="true" />
          </div>
        </div>
      </footer>
    </div>
  );
}
