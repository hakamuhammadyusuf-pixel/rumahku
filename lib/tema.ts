export type Tema = "terang" | "gelap" | "sistem";
export const temaSaya = (): Tema => { try { return (localStorage.getItem("rumahku-tema") as Tema) || "sistem"; } catch { return "sistem"; } };
export function pasangTema(t?: Tema) { if (t) try { localStorage.setItem("rumahku-tema", t); } catch { /* mode privat */ } const x = t ?? temaSaya(); document.documentElement.classList.toggle("gelap", x === "gelap" || (x === "sistem" && matchMedia("(prefers-color-scheme: dark)").matches)); }
