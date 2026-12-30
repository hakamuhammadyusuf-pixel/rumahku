"use client";
import { useCallback, useEffect, useRef, useState } from "react";
export class Galat extends Error { constructor(m: string, public kode: string) { super(m); } }
export async function kirim<T = unknown>(jalur: string, isi: object): Promise<T> {
  let r: Response; try { r = await fetch(jalur, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(isi) }); } catch { throw new Galat("Tidak ada koneksi internet. Catatan belum tersimpan, coba lagi setelah tersambung.", "PUTUS"); }
  const j = await r.json().catch(() => null) as { data?: T; galat?: string; kode?: string } | null;
  if (!r.ok || !j || j.galat) { if (j?.kode === "MASUK" && location.pathname !== "/masuk") location.replace("/masuk"); if (j?.kode === "PASANG" && location.pathname !== "/mulai") location.replace("/mulai"); throw new Galat(j?.galat ?? "Server sedang tidak bisa dihubungi. Coba lagi sebentar lagi.", j?.kode ?? "SERVER"); }
  return j.data as T;
}
export const panggil = <T = unknown>(aksi: string, isi: object = {}) => kirim<T>("/api/panggil", { aksi, ...isi });
export const pesanGalat = (e: unknown) => (e instanceof Error ? e.message : "Terjadi gangguan. Coba lagi.");
const simpanan = new Map<string, unknown>(), kabar = new EventTarget();
/** Setelah ada perubahan, semua data di layar dimuat ulang. */
export const segarkan = () => { simpanan.clear(); kabar.dispatchEvent(new Event("ubah")); };
export function useData<T>(aksi: string | null, isi: object = {}) {
  const k = aksi ? aksi + JSON.stringify(isi) : "", [s, set] = useState<{ k: string; data?: T; galat?: unknown }>(() => ({ k, data: simpanan.get(k) as T })), n = useRef(0);
  const muat = useCallback(() => { if (!k) return; const x = ++n.current, i = k.indexOf("{"); panggil<T>(k.slice(0, i), JSON.parse(k.slice(i))).then((data) => { simpanan.set(k, data); if (x === n.current) set({ k, data }); }, (galat) => { if (x === n.current) set((l) => ({ k, data: l.k === k ? l.data : undefined, galat })); }); }, [k]);
  useEffect(() => { muat(); kabar.addEventListener("ubah", muat); const f = () => { if (document.visibilityState === "visible") muat(); }; document.addEventListener("visibilitychange", f); return () => { kabar.removeEventListener("ubah", muat); document.removeEventListener("visibilitychange", f); }; }, [muat]);
  const cocok = s.k === k; return { data: cocok ? s.data ?? (simpanan.get(k) as T | undefined) : (simpanan.get(k) as T | undefined), lama: s.data, galat: cocok ? s.galat : undefined, ulang: muat };
}
