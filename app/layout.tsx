import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { Pemberitahuan } from "@/components/ui";
export const metadata: Metadata = { title: "Rumahku Finance", description: "Atur Hari Ini, Wujudkan Impian Nanti.", robots: { index: false, follow: false }, appleWebApp: { capable: true, title: "Rumahku", statusBarStyle: "default" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f1f4ec" }, { media: "(prefers-color-scheme: dark)", color: "#0f1814" }] };
const tema = `try{var t=localStorage.getItem("rumahku-tema")||"sistem";if(t==="gelap"||(t==="sistem"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("gelap")}catch(e){}`;
export default function Akar({ children }: { children: React.ReactNode }) {
  return <html lang="id" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: tema }} /></head><body><Pemberitahuan>{children}</Pemberitahuan></body></html>;
}
