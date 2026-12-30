export const rp = (n: number) => `${n < 0 && Math.round(n) !== 0 ? "-" : ""}Rp${Math.abs(Math.round(n)).toLocaleString("id-ID")}`;
export const rpSingkat = (n: number) => { const a = Math.abs(n), s = n < 0 ? "-" : ""; const f = (x: number) => x.toLocaleString("id-ID", { maximumFractionDigits: 1 }); return a >= 1e9 ? `${s}${f(a / 1e9)} M` : a >= 1e6 ? `${s}${f(a / 1e6)} jt` : a >= 1e3 ? `${s}${f(a / 1e3)} rb` : `${s}${f(a)}`; };
export const angka = (n: number, d = 2) => (Math.abs(n) < 1e-9 ? 0 : n).toLocaleString("id-ID", { maximumFractionDigits: d });
export const persen = (n: number | null) => (n === null || !isFinite(n) ? "-" : `${(n * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`);
/** Baca angka gaya Indonesia: 1.500,5 menjadi 1500.5 */
export function bacaAngka(s: string): number | null { const t = s.trim().replace(/\s/g, ""); if (!t) return null; const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, "") : t); return isFinite(n) ? n : null; }
export const idBaru = () => (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16)));
