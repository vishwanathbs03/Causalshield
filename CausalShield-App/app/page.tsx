import type { Metadata } from "next";
import { HomeClient } from "@/components/home/HomeClient";

export const metadata: Metadata = {
  title: "CausalShield AI | Home",
  description:
    "Trace the Cause. Stop the Threat. Prove the Fix. An intelligent software incident detection, AI-powered investigation, security enforcement and verified recovery platform.",
};

export default function HomePage() {
  return <HomeClient />;
}
