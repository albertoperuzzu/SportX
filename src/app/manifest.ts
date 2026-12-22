import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SportX Gestionale",
    short_name: "SportX",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#036b3a",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
