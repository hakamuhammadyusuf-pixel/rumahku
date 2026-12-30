"use client";
import Link from "next/link";
import { useState } from "react";
import { Depan, IsiSandi, KodePulih, Salah } from "@/components/Depan";
import { Isian, Tombol } from "@/components/ui";
import { kirim, pesanGalat } from "@/lib/api";
export default function Lupa() {
  const [nama, setNama] = useState(""), [kode, setKode] = useState(""), [sandi, setSandi] = useState(""), [sibuk, setSibuk] = useState(false), [galat, setGalat] = useState(""), [baru, setBaru] = useState("");
  if (baru) return <Depan judul="Password sudah diganti" anak="Ini kode pemulihan yang baru. Kode lama tidak berlaku lagi, dan kode ini hanya tampil sekali."><KodePulih kode={baru} /><Link href="/masuk" className="mt-5 grid min-h-13 place-items-center rounded-xl bg-utama font-semibold text-diatas">Sudah saya simpan, masuk</Link></Depan>;
  return <Depan judul="Lupa password"><form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (sibuk) return; setSibuk(true); setGalat(""); try { setBaru((await kirim<{ kode: string }>("/api/lupa", { nama, kode, sandi })).kode); } catch (x) { setGalat(pesanGalat(x)); } setSibuk(false); }}><Isian label="Username atau email"><input required className="isian" autoComplete="username" autoCapitalize="none" value={nama} onChange={(e) => setNama(e.target.value)} /></Isian><Isian label="Kode pemulihan"><input required className="isian uppercase" autoComplete="off" value={kode} onChange={(e) => setKode(e.target.value)} placeholder="xxxx-xxxx-xxxx-xxxx" /></Isian><IsiSandi baru label="Password baru" bantuan="Minimal 8 karakter." nilai={sandi} ubah={setSandi} /><Salah teks={galat} /><Tombol type="submit" className="min-h-13 w-full text-base" sibuk={sibuk}>Ganti password</Tombol></form><p className="mt-5 text-[15px] text-pudar">Tidak punya kodenya? Minta Owner mengganti password Anda di menu Pengaturan, Anggota keluarga.</p><Link href="/masuk" className="mt-2 inline-flex min-h-11 items-center font-semibold text-utama">Kembali ke halaman masuk</Link></Depan>;
}
