import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VISION — Personal Exam Tutor",
    short_name: "VISION",
    description: "Adaptive exam preparation, focused study, cited AI tutoring, and progress coaching.",
    start_url: "/",
    display: "standalone",
    background_color: "#080405",
    theme_color: "#080405",
    orientation: "portrait-primary",
    categories: ["education", "productivity"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
