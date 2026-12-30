"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Depan, IsiSandi, Salah } from "@/components/Depan";
import { Isian, Tombol } from "@/components/ui";
import { kirim, pesanGalat } from "@/lib/api";
export default function Masuk() {
  const [nama, setNama] = useState(""), [sandi, setSandi] = useState(""), [ingat, setIngat] = useState(true), [sibuk, setSibuk] = useState(false), [galat, setGalat] = useState("");
  useEffect(() => { kirim<{ terpasang: boolean }>("/api/mulai", { cek: true }).then((d) => { if (!d.terpasang) location.replace("/mulai"); }, (e) => setGalat(pesanGalat(e))); }, []);
  return <Depan judul="Masuk"><form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (sibuk) return; setSibuk(true); setGalat(""); try { await kirim("/api/masuk", { nama, sandi, ingat }); location.replace("/"); } catch (x) { setGalat(pesanGalat(x)); setSibuk(false); } }}><Isian label="Username atau email"><input required className="isian" autoComplete="username" autoCapitalize="none" spellCheck={false} value={nama} onChange={(e) => setNama(e.target.value)} /></Isian><IsiSandi label="Password" nilai={sandi} ubah={setSandi} />
    <div className="flex flex-wrap items-center justify-between gap-2"><label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" className="size-5 accent-(--utama)" checked={ingat} onChange={(e) => setIngat(e.target.checked)} />Tetap masuk</label><Link href="/lupa" className="inline-flex min-h-11 items-center font-semibold text-utama">Lupa password?</Link></div><Salah teks={galat} /><Tombol type="submit" className="min-h-13 w-full text-base" sibuk={sibuk}>Masuk</Tombol></form></Depan>;
}
