import type { MetadataRoute } from "next";

// Installable, so phone alerts also work on iPhone (Safari only delivers web push to home-screen apps).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sideline",
    short_name: "Sideline",
    description: "Game-day mode for your Solana prediction-market positions.",
    start_url: "/portfolio",
    display: "standalone",
    background_color: "#0b0d10",
    theme_color: "#0b0d10",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
