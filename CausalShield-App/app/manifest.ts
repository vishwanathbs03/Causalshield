import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CausalShield AI",
    short_name: "CausalShield",
    description:
      "CausalShield AI is an AI-assisted incident investigation and verified recovery platform. Autonomous Intelligence. Verified Recovery. Human Control.",
    start_url: "/",
    display: "standalone",
    background_color: "#0b1120",
    theme_color: "#0b1120",
    icons: [
      {
        src: "/favicon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
