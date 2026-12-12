import type { Metadata, Viewport } from "next";
import { Archivo, Geist, Geist_Mono, JetBrains_Mono, Jost } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const jostDisplay = Jost({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const archivoLabel = Archivo({
  variable: "--font-label",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const viewport: Viewport = {
  themeColor: "#080808",
};

export const metadata: Metadata = {
  applicationName: "CausalShield AI",
  title: "CausalShield AI | Intelligent Incident Response",
  description:
    "CausalShield AI is an AI-assisted incident investigation and verified recovery platform. Autonomous Intelligence. Verified Recovery. Human Control.",
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "CausalShield AI | Intelligent Incident Response",
    description:
      "Autonomous Intelligence. Verified Recovery. Human Control. Security-gated AI incident investigation and hash-verified recovery.",
    images: [{ url: "/causalshield-og.svg", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "CausalShield AI | Intelligent Incident Response",
    description:
      "Autonomous Intelligence. Verified Recovery. Human Control. Security-gated AI incident investigation and hash-verified recovery.",
    images: ["/causalshield-og.svg"],
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${jostDisplay.variable} ${archivoLabel.variable} ${jetbrainsMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
