import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "우리 교환일기",
    short_name: "교환일기",
    description: "둘만의 교환일기",
    start_url: "/",
    display: "standalone",
    background_color: "#fff7f5",
    theme_color: "#fb7185",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
