"use client";
import { useState } from "react";
import { FileSpreadsheet, Printer } from "lucide-react";
import { Garis, Judulan, Kategori, MasukKeluar } from "@/components/Grafik";
import { useSaya } from "@/components/Sesi";
import { Galat, Judul, Memuat, PilihPeriode, Tabel, Tombol, useKabar } from "@/components/ui";
import { persen, rp } from "@/lib/angka";
import { panggil, pesanGalat, useData } from "@/lib/api";
import { unduhLaporan } from "@/lib/excel";
import { labelPeriode, namaBulan, periode } from "@/lib/tanggal";
import type { Daftar, Lap } from "@/lib/tipe";
export default function Laporan() {
  const [p, setP] = useState(() => periode("bulan")), { data: d, galat, ulang } = useData<Lap>("laporan", { dari: p.dari, sampai: p.sampai }), saya = useSaya(), [sibuk, setSibuk] = useState(false), kabari = useKabar();
  const excel = async () => { setSibuk(true); try { await unduhLaporan(d!, await panggil<Daftar>("daftar", { dari: d!.dari, sampai: d!.sampai, semua: true }), saya.keluarga); kabari("Laporan Excel sudah diunduh."); } catch (e) { kabari(pesanGalat(e), "galat"); } setSibuk(false); };
  const baris: [string, number, boolean?][] = d ? [["Saldo awal", d.saldoAwal], ...(d.saldoBaru ? [["Saldo awal rekening baru", d.saldoBaru] as [string, number]] : []), ["Total pemasukan", d.masuk], ["Total pengeluaran", -d.keluar], ...(d.pinjaman ? [["Pinjaman diterima", d.pinjaman] as [string, number]] : []), ...(d.pindah ? [["Transfer dengan rekening pribadi anggota lain", d.pindah] as [string, number]] : []), ["Saldo akhir", d.saldoAkhir, true]] : [];
  return <><Judul teks="Laporan" anak={d ? labelPeriode(d) : labelPeriode(p)}><span className="tanpa-cetak flex flex-wrap gap-2"><Tombol gaya="garis" disabled={!d} ikon={<Printer />} onClick={() => print()}>Cetak atau simpan PDF</Tombol><Tombol disabled={!d} sibuk={sibuk} ikon={<FileSpreadsheet />} onClick={excel}>Unduh Excel</Tombol></span></Judul>
    <div className="tanpa-cetak mb-5"><PilihPeriode nilai={p} ubah={setP} /></div>
    {galat && !d ? <Galat galat={galat} ulang={ulang} /> : !d ? <Memuat tinggi="h-96" /> : <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Judulan judul="Dari saldo awal ke saldo akhir"><dl>{baris.map(([k, v, t]) => <div key={k} className={`flex justify-between gap-4 py-2 ${t ? "mt-1 border-t-2 border-emas2 pt-3 text-xl font-extrabold tracking-tight" : ""}`}><dt>{k}</dt><dd className={t ? "" : "font-semibold"}>{rp(v)}</dd></div>)}</dl></Judulan>
      <Judulan judul="Ukuran kesehatan keuangan"><dl>{[["Sisa uang", rp(d.sisa)], ["Pengeluaran dari pemasukan", persen(d.persenKeluar)], ["Ditabung di periode ini", rp(d.ditabung)], ["Ditabung dari pemasukan", persen(d.persenTabung)], ["Total tabungan", rp(d.tabungan)], ["Sisa utang sekarang", rp(d.utang.sisa)]].map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt>{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl></Judulan>
      <Judulan judul="Pemasukan dan pengeluaran"><MasukKeluar data={d.titik} harian={d.harian} /></Judulan><Judulan judul="Perubahan saldo"><Garis data={d.titik} kunci="saldo" harian={d.harian} warna="var(--g1)" nama="Saldo" tinggi={256} /></Judulan>
      <Judulan judul="Pengeluaran per kategori"><Kategori data={d.katKeluar} /></Judulan><Judulan judul="Pemasukan per kategori"><Kategori data={d.katMasuk.map((x) => ({ ...x, kelompok: x.kelompok === "Pribadi" ? "Pribadi" : x.nama }))} /></Judulan>
      <section className="min-w-0 lg:col-span-2"><h2 className="mb-3 text-lg">Per rekening</h2><Tabel kepala={["Rekening", ["Saldo awal", "kanan"], ["Masuk", "kanan"], ["Keluar", "kanan"], ["Saldo akhir", "kanan"]]}>{d.rekening.map((r, i) => <tr key={i}><td>{r.nama}</td><td className="text-right">{rp(r.awal + r.baru)}</td><td className="text-right">{rp(r.masuk)}</td><td className="text-right">{rp(r.keluar)}</td><td className="text-right font-bold">{rp(r.awal + r.baru + r.masuk - r.keluar)}</td></tr>)}</Tabel><p className="mt-2 text-sm text-pudar">Transfer antar rekening ikut di kolom masuk dan keluar tabel ini.</p></section>
      <section className="min-w-0"><h2 className="mb-3 text-lg">Per anggota</h2><Tabel kepala={["Pencatat", ["Pemasukan", "kanan"], ["Pengeluaran", "kanan"], ["Pribadi", "kanan"]]}>{d.orang.map((o) => <tr key={o.nama}><td>{o.nama}</td><td className="text-right">{rp(o.masuk)}</td><td className="text-right">{rp(o.keluar)}</td><td className="text-right">{rp(o.pribadi)}</td></tr>)}</Tabel></section>
      {d.anggaran.length > 0 && <section className="min-w-0"><h2 className="mb-3 text-lg">Anggaran</h2><Tabel kepala={["Anggaran", ["Batas", "kanan"], ["Terpakai", "kanan"], ["Sisa", "kanan"]]}>{d.anggaran.flatMap((b) => b.isi.map((a) => <tr key={a.id}><td>{a.nama}{d.anggaran.length > 1 && <span className="block text-sm text-pudar">{namaBulan(b.bulan)}</span>}</td><td className="text-right">{rp(a.batas)}</td><td className="text-right">{rp(a.terpakai)}</td><td className={`text-right font-bold ${a.terpakai > a.batas ? "text-buruk" : ""}`}>{rp(a.batas - a.terpakai)}</td></tr>))}</Tabel></section>}
    </div>}</>;
}
