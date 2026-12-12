"use client";

import Link from "next/link";

export function CausalShieldLogo({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M32 4L54 12.5V30.5C54 44.2 44.6 55.6 32 60C19.4 55.6 10 44.2 10 30.5V12.5L32 4Z"
        fill="#151419"
        stroke="#3B82F6"
        strokeWidth="4"
      />
      <path
        d="M23 32.5L29.2 38.5L42 24.5"
        stroke="#93C5FD"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="17" r="3" fill="#93C5FD" />
      <circle cx="21" cy="24" r="2.5" fill="#3B82F6" />
      <circle cx="43" cy="24" r="2.5" fill="#3B82F6" />
      <path
        d="M23 24H30M34 24H41M32 19.8V24"
        stroke="#3B82F6"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CausalShieldBrandLink() {
  return (
    <Link
      href="/"
      className="ops-brand"
      aria-label="CausalShield AI — Intelligent Incident Response, navigate to Home"
    >
      <span className="ops-logo" aria-hidden="true">
        <CausalShieldLogo size={20} />
      </span>
      <span className="ops-brand-inline">
        <strong>CAUSALSHIELD AI</strong>
        <span className="ops-brand-sep" aria-hidden="true">
          |
        </span>
        <span className="ops-brand-sub">INTELLIGENT INCIDENT RESPONSE</span>
        <span className="cs-motif-wrap" aria-hidden="true">
          <span className="cs-motif-line" />
          <span className="cs-motif-diamond" />
        </span>
      </span>
    </Link>
  );
}
