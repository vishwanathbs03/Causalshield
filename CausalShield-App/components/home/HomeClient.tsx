"use client";

import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  FileCheck2,
  FileSearch,
  FileText,
  GitBranch,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Wrench,
} from "lucide-react";
import { AppHeader } from "@/components/layout/AppHeader";
import { CausalShieldLogo } from "@/components/layout/CausalShieldBrandLink";
import { ProblemVisualCards } from "@/components/shared/ProblemVisualCards";

const CAPABILITIES = [
  {
    title: "Intelligent Incident Detection",
    description:
      "Continuously monitors synthetic checkout telemetry, captures HTTP 500 failures, and creates deduplicated incident baselines.",
    icon: Activity,
  },
  {
    title: "Evidence Collection & Correlation",
    description:
      "Gathers customer failure events, runtime configuration snapshots, and source context into a structured evidence bundle.",
    icon: FileSearch,
  },
  {
    title: "Deterministic Security Gateway",
    description:
      "Enforces read-only tool policies, denies unauthorized shell or write actions before execution, and redacts sensitive values.",
    icon: Lock,
  },
  {
    title: "AI Investigation",
    description:
      "Uses Google Gemini on approved, redacted evidence to formulate structured root-cause hypotheses without answer-leading hints.",
    icon: BrainCircuit,
  },
  {
    title: "Controlled Remediation",
    description:
      "Produces typed remediation proposals in an isolated candidate workspace while keeping the protected baseline untouched.",
    icon: Wrench,
  },
  {
    title: "Independent Verification",
    description:
      "Executes named verification checks against the isolated candidate to prove recovery before any human decision.",
    icon: ShieldCheck,
  },
  {
    title: "Human Approval",
    description:
      "Requires explicit operator approval or rejection bound to the exact verified candidate hash before any release.",
    icon: FileCheck2,
  },
  {
    title: "Incident Reporting",
    description:
      "Generates an auditable, tamper-evident incident report linking detection, evidence, verification, and human sign-off.",
    icon: FileText,
  },
];

const NAV_DESTINATIONS = [
  {
    title: "Live Operations",
    description:
      "Open the interactive workflow canvas, Evidence Graph, remediation controls, and live execution stream.",
    href: "/operations",
    cta: "Open Live Operations",
    icon: GitBranch,
  },
  {
    title: "DemoStore",
    description:
      "Trigger synthetic checkout requests, inject configuration faults, and observe HTTP 200 vs HTTP 500 behavior.",
    href: "/store",
    cta: "Open DemoStore",
    icon: ShoppingBag,
  },
  {
    title: "Incidents",
    description:
      "Inspect active incident telemetry, service failure counts, and deduplicated customer event details.",
    href: "/operations?section=incidents",
    cta: "View Incidents",
    icon: AlertTriangle,
  },
  {
    title: "Reports",
    description:
      "Review generated incident reports, verification summaries, and tamper-evident security audit records.",
    href: "/operations?section=reports",
    cta: "View Reports",
    icon: FileText,
  },
];

export function HomeClient() {
  return (
    <div className="ops-shell min-h-screen bg-[#0D0C0F] text-[#F5F3F1]">
      <AppHeader activeRoute="home" />

      <main className="mx-auto w-full max-w-[1220px] flex-1 space-y-16 px-6 pb-20 pt-12">
        {/* A. HERO SECTION */}
        <section
          aria-label="Hero"
          className="relative overflow-hidden rounded-2xl border border-[#302D35] bg-[#151419] p-8 shadow-[0_24px_64px_rgba(0,0,0,0.45)] sm:p-12"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-[#3B82F6]/20 blur-3xl"
          />
          <div className="relative z-10 max-w-3xl space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#60A5FA]/35 bg-[#3B82F6]/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
              <CausalShieldLogo size={14} />
              <span>Intelligent Incident Response Platform</span>
            </div>

            <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight text-[#F5F3F1] sm:text-6xl">
              CAUSALSHIELD AI
            </h1>

            <p className="text-xl font-semibold tracking-tight text-[#93C5FD] sm:text-2xl">
              Trace the Cause. Stop the Threat. Prove the Fix.
            </p>

            <p className="max-w-2xl text-base leading-relaxed text-[#A39EA9] sm:text-lg">
              An intelligent software incident detection, AI-powered investigation, security
              enforcement and verified recovery platform.
            </p>

            <div className="flex flex-wrap gap-4 pt-2">
              <Link
                href="/operations"
                className="inline-flex items-center gap-2 rounded-lg bg-[#3B82F6] px-5 py-3 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-[#60A5FA]"
              >
                Explore Live Operations
                <ArrowRight className="size-4" />
              </Link>
              <Link
                href="/store"
                className="inline-flex items-center gap-2 rounded-lg border border-[#302D35] bg-[#1C1A20] px-5 py-3 text-sm font-semibold text-[#F5F3F1] transition-all hover:-translate-y-0.5 hover:border-[#60A5FA]"
              >
                Explore DemoStore
                <ShoppingBag className="size-4 text-[#93C5FD]" />
              </Link>
            </div>
          </div>
        </section>

        {/* B. THE PROBLEM */}
        <section
          aria-labelledby="home-problem-heading"
          className="relative overflow-hidden border-y border-[#302D35]/70 py-14 sm:py-20"
          style={{ animation: "pl-fade-up 0.45s var(--pl-ease) both" }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-16 mx-auto h-48 max-w-2xl rounded-full bg-[#3B82F6]/10 blur-3xl"
          />
          <div className="relative z-10 mx-auto max-w-5xl space-y-5 text-center">
            <div className="inline-flex items-center gap-2.5">
              <span className="size-1.5 rotate-45 bg-[#60A5FA]" aria-hidden="true" />
              <p className="font-label text-xs font-semibold uppercase tracking-[0.18em] text-[#60A5FA]">
                THE PROBLEM
              </p>
              <span className="size-1.5 rotate-45 bg-[#60A5FA]" aria-hidden="true" />
            </div>

            <h2
              id="home-problem-heading"
              className="font-display text-2xl font-extrabold uppercase leading-[1.1] tracking-tight text-[#F5F3F1] sm:text-3xl lg:text-[2.5rem]"
            >
              <span className="block">SOFTWARE FAILURES ARE EASY TO DETECT.</span>
              <span className="mt-1 block">
                SAFE RECOVERY IS <span className="text-[#93C5FD]">THE HARD PART.</span>
              </span>
            </h2>

            <div
              aria-hidden="true"
              className="mx-auto h-px w-20 bg-gradient-to-r from-transparent via-[#60A5FA]/70 to-transparent"
            />

            <p className="mx-auto max-w-2xl text-base leading-relaxed text-[#A39EA9] sm:text-lg">
              An application fails. Engineers search through logs, configuration and source code.
              AI can suggest a fix, but suggestions alone do not prove that a correction is safe.
            </p>
          </div>

          <ProblemVisualCards className="relative z-10 mt-14 sm:mt-16" />
        </section>

        {/* C. PLATFORM OVERVIEW */}
        <section aria-labelledby="platform-overview-heading" className="space-y-6">
          <div className="space-y-2">
            <p className="font-label text-xs font-semibold uppercase tracking-[0.14em] text-[#60A5FA]">
              Platform Overview
            </p>
            <h2
              id="platform-overview-heading"
              className="font-display text-2xl font-bold uppercase tracking-tight text-[#F5F3F1] sm:text-3xl"
            >
              End-to-End Incident Intelligence &amp; Verified Recovery
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <article
                  key={cap.title}
                  className="group rounded-xl border border-[#302D35] bg-[#151419] p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[#60A5FA]/70 hover:bg-[#1C1A20]"
                >
                  <div className="mb-3 inline-flex size-10 items-center justify-center rounded-lg border border-[#302D35] bg-[#1C1A20] text-[#93C5FD] transition-colors group-hover:border-[#60A5FA]/50 group-hover:bg-[#3B82F6]/20">
                    <Icon className="size-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-[#F5F3F1]">{cap.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#A39EA9]">{cap.description}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* D. NAVIGATION SECTION */}
        <section aria-labelledby="explore-platform-heading" className="space-y-6">
          <div className="space-y-2">
            <p className="font-label text-xs font-semibold uppercase tracking-[0.14em] text-[#60A5FA]">
              Application Routes
            </p>
            <h2
              id="explore-platform-heading"
              className="font-display text-2xl font-bold uppercase tracking-tight text-[#F5F3F1] sm:text-3xl"
            >
              Navigate CausalShield AI
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {NAV_DESTINATIONS.map((dest) => {
              const Icon = dest.icon;
              return (
                <Link
                  key={dest.title}
                  href={dest.href}
                  className="group flex flex-col justify-between rounded-xl border border-[#302D35] bg-[#151419] p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[#60A5FA] hover:bg-[#1C1A20]"
                >
                  <div>
                    <div className="mb-3 inline-flex size-10 items-center justify-center rounded-lg border border-[#302D35] bg-[#1C1A20] text-[#93C5FD]">
                      <Icon className="size-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-bold text-[#F5F3F1]">{dest.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#A39EA9]">
                      {dest.description}
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#93C5FD] group-hover:text-white">
                    {dest.cta}
                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      </main>

      {/* F. FOOTER */}
      <footer className="border-t border-[#302D35] bg-[#0D0C0F] px-6 py-8">
        <div className="mx-auto flex max-w-[1220px] flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-display text-sm font-bold uppercase tracking-tight text-[#F5F3F1]">
              CAUSALSHIELD AI
            </p>
            <p className="text-xs text-[#A39EA9]">
              Trace the Cause. Stop the Threat. Prove the Fix.
            </p>
          </div>
          <p className="text-xs font-medium text-[#A39EA9]">
            Intelligent Incident Response Platform.
          </p>
        </div>
      </footer>
    </div>
  );
}
