import type { Metadata } from "next";
import { OverviewClient } from "@/components/overview/OverviewClient";
import "./overview.css";

export const metadata: Metadata = {
  title: "CausalShield AI | Product Overview",
  description:
    "Autonomous Intelligence. Verified Recovery. Human Control. CausalShield AI investigates application failures with evidence, tests proposed corrections independently, and keeps final approval under human control.",
};

export default function OverviewPage() {
  return <OverviewClient />;
}
