"use client";

import Link from "next/link";
import { CausalShieldBrandLink } from "@/components/layout/CausalShieldBrandLink";

type AppHeaderProps = {
  activeRoute: "home" | "operations" | "store" | "incidents" | "reports";
  rightSlot?: React.ReactNode;
};

export function AppHeader({ activeRoute, rightSlot }: AppHeaderProps) {
  return (
    <header className="ops-topbar">
      <CausalShieldBrandLink />

      <nav className="ops-nav" aria-label="Primary navigation">
        <Link
          className={`ops-nav-link ${activeRoute === "home" ? "active" : ""}`}
          href="/"
          aria-current={activeRoute === "home" ? "page" : undefined}
        >
          Home
        </Link>
        <Link
          className={`ops-nav-link ${activeRoute === "operations" ? "active" : ""}`}
          href="/operations"
          aria-current={activeRoute === "operations" ? "page" : undefined}
        >
          Live Operations
        </Link>
        <Link
          className={`ops-nav-link ${activeRoute === "store" ? "active" : ""}`}
          href="/store"
          aria-current={activeRoute === "store" ? "page" : undefined}
        >
          DemoStore
        </Link>
        <Link
          className={`ops-nav-link ${activeRoute === "incidents" ? "active" : ""}`}
          href="/operations?section=incidents"
          aria-current={activeRoute === "incidents" ? "page" : undefined}
        >
          Incidents
        </Link>
        <Link
          className={`ops-nav-link ${activeRoute === "reports" ? "active" : ""}`}
          href="/operations?section=reports"
          aria-current={activeRoute === "reports" ? "page" : undefined}
        >
          Reports
        </Link>
      </nav>

      {rightSlot && <div className="ops-header-right">{rightSlot}</div>}
    </header>
  );
}
