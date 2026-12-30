"use client";
import { useEffect, useState } from "react";
import { Copy, Eye, EyeOff } from "lucide-react";
import { pasangTema } from "@/lib/tema";
import { Tiga, Tombol, useKabar } from "./ui";
export function KodePulih({ kode }: { kode: string }) { const kabari = useKabar(); return <div className="rounded-2xl border-2 border-dashed border-emas2 bg-emaslembut p-4 text-center"><p className="select-all whitespace-nowrap text-[clamp(.95rem,4.6vw,1.2rem)] font-extrabold tracking-wide">{kode}</p><Tombol gaya="polos" ikon={<Copy />} onClick={() => navigator.clipboard?.writeText(kode).then(() => kabari("Kode disalin."), () => kabari("Tidak bisa menyalin otomatis. Tulis kodenya.", "galat"))}>Salin</Tombol></div>; }
/** Bingkai halaman sebelum login. */
export function Depan({ judul, anak, children }: { judul: string; anak?: string; children: React.ReactNode }) {
  useEffect(() => pasangTema(), []);
  return <main className="mx-auto grid min-h-dvh max-w-6xl items-center gap-8 px-5 py-8 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
    <div className="flex flex-col items-center text-center lg:items-start lg:text-left"><Tiga nama="utama" ukuran={380} className="apung h-auto w-52 sm:w-64 lg:w-[27rem]" /><p className="mt-3 text-3xl font-extrabold tracking-tight lg:mt-8 lg:text-5xl">Rumahku Finance</p><p className="mt-1.5 text-lg text-pudar lg:text-xl">Atur Hari Ini, Wujudkan Impian Nanti.</p></div>
    <section className="kaca mx-auto w-full max-w-md rounded-[2rem] p-6 sm:p-8"><h1 className="text-2xl">{judul}</h1>{anak && <p className="mt-1 text-pudar">{anak}</p>}<div className="mt-6">{children}</div></section></main>;
}
export function IsiSandi({ nilai, ubah, label, baru, bantuan }: { nilai: string; ubah: (s: string) => void; label: string; baru?: boolean; bantuan?: string }) {
  const [lihat, set] = useState(false), id = `sandi-${label.replace(/\W/g, "")}`; return <div><label htmlFor={id} className="mb-1.5 block text-[15px] font-semibold">{label}</label><span className="relative block"><input id={id} required type={lihat ? "text" : "password"} autoComplete={baru ? "new-password" : "current-password"} minLength={baru ? 8 : undefined} className="isian pr-13" value={nilai} onChange={(e) => ubah(e.target.value)} /><button type="button" aria-label={lihat ? "Sembunyikan password" : "Tampilkan password"} onClick={() => set(!lihat)} className="absolute right-0.5 top-0.5 grid size-11 place-items-center rounded-lg text-pudar">{lihat ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</button></span>{bantuan && <span className="mt-1 block text-sm text-pudar">{bantuan}</span>}</div>;
}
export const Salah = ({ teks }: { teks: string }) => (teks ? <p role="alert" className="rounded-xl bg-buruklembut p-3 text-[15px] text-buruk">{teks}</p> : null);
