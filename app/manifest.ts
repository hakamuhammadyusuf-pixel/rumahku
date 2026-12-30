import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "Rumahku Finance", short_name: "Rumahku", description: "Atur Hari Ini, Wujudkan Impian Nanti.", start_url: "/", display: "standalone", background_color: "#f1f4ec", theme_color: "#f1f4ec", lang: "id", icons: [{ src: "/ikon-192.png", sizes: "192x192", type: "image/png" }, { src: "/ikon-512.png", sizes: "512x512", type: "image/png" }, { src: "/ikon-penuh.png", sizes: "512x512", type: "image/png", purpose: "maskable" }] };
}
