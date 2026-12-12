import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "CausalShield AI | DemoStore",
  description:
    "CausalShield AI synthetic DemoStore for safe checkout failure detection and pre-fault baseline verification.",
};

export default function DemoStoreLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
