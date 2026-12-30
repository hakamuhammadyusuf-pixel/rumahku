"use client";
import { useEffect, useState } from "react";
import { Lock, Plus, Repeat, Search } from "lucide-react";
import Link from "next/link";
import { panggil, pesanGalat, useData } from "@/lib/api";
import { rp } from "@/lib/angka";
import { labelPeriode, periode } from "@/lib/tanggal";
import type { Daftar, Pilihan, Trx } from "@/lib/tipe";
import { DaftarTrx } from "./Baris";
import { useCatat } from "./Kerangka";
import { useSaya } from "./Sesi";
import { Galat, Judul, Kosong3, Memuat, Pilih, PilihPeriode, Tombol, useKabar } from "./ui";
export function useTunda(v: string, ms = 300) { const [x, set] = useState(v); useEffect(() => { const t = setTimeout(() => set(v), ms); return () => clearTimeout(t); }, [v, ms]); return x; }
/** Daftar transaksi per halaman, dipakai di Pemasukan, Pengeluaran, dan riwayat rekening. */
export function IsiDaftar({ saring, sudut, kosong }: { saring: object; sudut?: string; kosong: React.ReactNode }) {
  const { data, galat, ulang } = useData<Daftar>("daftar", saring), [lebih, setLebih] = useState<{ k: Daftar; d: Trx[]; hal: number; lagi: boolean } | null>(null), [sibuk, setSibuk] = useState(false), kabari = useKabar();
  if (galat && !data) return <Galat galat={galat} ulang={ulang} />; if (!data) return <div className="space-y-3"><Memuat tinggi="h-16" /><Memuat tinggi="h-56" /></div>;
  const l = lebih?.k === data ? lebih : null, d = [...data.baris, ...(l?.d ?? [])], lagi = l ? l.lagi : data.lagi;
  return <>{data.lain.map((x) => <p key={x.nama} className="mb-3 flex items-center gap-2.5 rounded-2xl bg-lembut px-4 py-3 text-[15px]"><Lock className="size-4 shrink-0 text-pudar" /><span>{x.n} transaksi pribadi {x.nama}{x.keluar > 0 && <>, keluar <b>{rp(x.keluar)}</b></>}{x.masuk > 0 && <>, masuk <b>{rp(x.masuk)}</b></>}</span></p>)}
    {d.length ? <DaftarTrx d={d} sudut={sudut} /> : kosong}
    {lagi && <div className="mt-5 text-center"><Tombol gaya="garis" sibuk={sibuk} onClick={async () => { setSibuk(true); const hal = (l?.hal ?? 0) + 1; try { const r = await panggil<Daftar>("daftar", { ...saring, halaman: hal }); setLebih({ k: data, d: [...(l?.d ?? []), ...r.baris], hal, lagi: r.lagi }); } catch (e) { kabari(pesanGalat(e), "galat"); } setSibuk(false); }}>Tampilkan lebih banyak</Tombol></div>}</>;
}
export function HalamanTrx({ jenis }: { jenis: "masuk" | "keluar" }) {
  const [p, setP] = useState(() => periode("bulan")), [cari, setCari] = useState(""), [kat, setKat] = useState(""), [status, setStatus] = useState(""), [punya, setPunya] = useState(""), c = useTunda(cari), catat = useCatat(), saya = useSaya(), pil = useData<Pilihan>("pilihan").data, k = pil?.kategori.filter((x) => x.jenis === jenis) ?? [], masuk = jenis === "masuk";
  const saring = { jenis, dari: p.dari, sampai: p.sampai, ...(c ? { cari: c } : {}), ...(kat.startsWith("g:") ? { kelompok: kat.slice(2) } : kat ? { kategori: kat } : {}), ...(status ? { status } : {}), ...(punya ? { punya } : {}) }, { data } = useData<Daftar>("daftar", saring), total = data ? (masuk ? data.jumlah.masuk + data.lain.reduce((a, x) => a + x.masuk, 0) : data.jumlah.keluar + data.lain.reduce((a, x) => a + x.keluar, 0)) : 0;
  return <><Judul teks={masuk ? "Pemasukan" : "Pengeluaran"} anak={labelPeriode(p)} />
    <div className="kaca mb-5 flex flex-wrap items-center justify-between gap-4 rounded-[1.75rem] p-5"><div><p className="text-pudar">{masuk ? "Total diterima" : "Total keluar"}</p><p className={`text-3xl font-extrabold tracking-tight ${data ? "" : "opacity-40"}`}>{rp(total)}</p>{!!data?.jumlah.menunggu && <p className="mt-0.5 text-[15px] text-awas">{masuk ? "Belum diterima" : "Belum dibayar"} {rp(data.jumlah.menunggu)}</p>}</div><Tombol className="min-h-14 px-6 text-base max-sm:w-full" ikon={<Plus />} onClick={() => catat({ jenis })}>{masuk ? "Tambah Pemasukan" : "Tambah Pengeluaran"}</Tombol></div>
    <div className="mb-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center max-sm:[&_select]:w-full max-sm:[&_select]:px-2.5 max-sm:[&_select]:text-[15px]"><label className="relative col-span-2 sm:w-64"><Search className="absolute left-3.5 top-3.5 size-5 text-pudar" /><input type="search" aria-label="Cari transaksi" className="isian pl-11" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama atau catatan" /></label><div className={p.jenis === "khusus" ? "max-sm:col-span-2" : ""}><PilihPeriode nilai={p} ubah={setP} /></div>
      <select aria-label="Kategori" className="isian w-auto max-w-full" value={kat} onChange={(e) => setKat(e.target.value)}><option value="">Semua kategori</option>{[...new Set(k.map((x) => x.kelompok))].map((g) => <optgroup key={g} label={g}>{!masuk && <option value={`g:${g}`}>Semua {g.toLowerCase()}</option>}{k.filter((x) => x.kelompok === g).map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}</optgroup>)}</select>
      <Pilih label="Status" nilai={status} ubah={setStatus} pilihan={[{ nilai: "", teks: "Semua status" }, { nilai: "selesai", teks: masuk ? "Sudah diterima" : "Sudah dibayar" }, { nilai: "menunggu", teks: masuk ? "Belum diterima" : "Belum dibayar" }]} />
      <Pilih label="Pencatat" nilai={punya} ubah={setPunya} pilihan={[{ nilai: "", teks: "Semua pencatat" }, { nilai: "saya", teks: `Dicatat ${saya.nama}` }, { nilai: "pribadi", teks: "Pribadi saya" }]} /></div>
    <IsiDaftar saring={saring} kosong={c || kat || status || punya ? <p className="rounded-2xl border border-dashed border-garis2 px-5 py-10 text-center text-pudar">Tidak ada yang cocok dengan pencarian ini.</p> : <Kosong3 nama={masuk ? "koin" : "dompet"} judul={masuk ? "Belum ada pemasukan" : "Belum ada pengeluaran"} tombol={<Tombol gaya="garis" ikon={<Plus />} onClick={() => catat({ jenis })}>{masuk ? "Tambah Pemasukan" : "Tambah Pengeluaran"}</Tombol>}>{masuk ? "Catat gaji atau pemasukan lain di sini." : "Catat yang kecil juga, seperti parkir dan jajan. Biasanya itu yang terlupa."}</Kosong3>} />
    <p className="mt-6 text-center"><Link href="/tagihan" className="inline-flex min-h-11 items-center gap-2 font-semibold text-utama"><Repeat className="size-4" />{masuk ? "Atur pemasukan rutin, misalnya gaji" : "Atur tagihan rutin"}</Link></p></>;
}
