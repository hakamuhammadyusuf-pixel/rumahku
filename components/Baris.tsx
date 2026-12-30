"use client";
import Link from "next/link";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Check, HandCoins, Image as Gambar, Lock } from "lucide-react";
import { useState } from "react";
import { rp } from "@/lib/angka";
import { useData } from "@/lib/api";
import { hariIni, panjang } from "@/lib/tanggal";
import type { Pilihan, Trx } from "@/lib/tipe";
import { PilihRek } from "./FormTransaksi";
import { useCatat } from "./Kerangka";
import { useSaya } from "./Sesi";
import { Isian, Jendela, Memuat, Tanda, Tombol, Uang, useSimpan } from "./ui";
const IKON = { masuk: [ArrowDownLeft, "bg-mint text-utama dark:text-tinta"], keluar: [ArrowUpRight, "bg-krem text-emas"], transfer: [ArrowLeftRight, "bg-lembut text-pudar"], pinjaman: [HandCoins, "bg-emaslembut text-emas"] } as const;
/** Satu transaksi. sudut = rekening yang sedang dibuka, supaya transfer terlihat masuk atau keluar. */
export function BarisTrx({ t, sudut }: { t: Trx; sudut?: string }) {
  const catat = useCatat(), saya = useSaya(), [I, w] = IKON[t.jenis], masukSini = sudut && t.tujuan === sudut, tanda = t.jenis === "transfer" ? (sudut ? (masukSini ? "+" : "-") : "") : t.jenis === "keluar" ? "-" : "+", warna = tanda === "+" ? "text-baik" : "";
  const ket = [t.jenis === "transfer" ? `${t.rekening_nama} ke ${t.tujuan_nama}` : t.jenis === "pinjaman" ? "Pinjaman, bukan pemasukan" : t.nama !== t.kategori_nama ? t.kategori_nama : null, t.jenis === "transfer" ? null : t.rekening_nama, t.pembuat !== saya.id ? `oleh ${t.pembuat_nama}` : null].filter(Boolean).join(", ");
  const isi = <><span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${w}`}><I className="size-5" /></span><span className="min-w-0 flex-1"><span className="flex items-center gap-1.5"><span className="truncate font-semibold">{t.nama}</span>{t.pribadi && <Lock className="size-3.5 shrink-0 text-pudar" aria-label="Pribadi" />}{t.ada_bukti && <Gambar className="size-3.5 shrink-0 text-pudar" aria-label="Ada foto" />}</span><span className="block truncate text-sm text-pudar">{ket}</span></span><span className="shrink-0 text-right"><span className={`block font-bold ${warna}`}>{tanda}{rp(t.nominal)}</span>{t.status === "menunggu" && <Tanda jenis="awas">{t.jenis === "masuk" ? "Belum diterima" : "Belum dibayar"}</Tanda>}</span></>, k = "flex w-full items-center gap-3 py-3 text-left";
  if (t.jenis === "pinjaman") return <Link href="/utang" className={k}>{isi}</Link>; if (t.setoran) return <Link href="/target" className={k}>{isi}</Link>;
  if (t.induk) return <div className={k}>{isi}</div>; return <button className={k} onClick={() => catat({ ubah: t })}>{isi}</button>;
}
export function DaftarTrx({ d, sudut }: { d: Trx[]; sudut?: string }) {
  const hari = [...new Set(d.map((t) => t.tanggal))], h = hariIni();
  return <div className="space-y-5">{hari.map((x) => { const isi = d.filter((t) => t.tanggal === x); return <section key={x}><h2 className="mb-1.5 px-1 text-[15px] text-pudar">{x === h ? "Hari ini" : panjang(x)}</h2><div className="panel divide-y divide-garis px-4">{isi.map((t) => <BarisTrx key={t.id} t={t} sudut={sudut} />)}</div></section>; })}</div>;
}
/** Tandai tagihan sudah dibayar atau pemasukan sudah diterima. */
export function Selesaikan({ t, tutup }: { t: Pick<Trx, "id" | "jenis" | "nama" | "nominal" | "rekening">; tutup: () => void }) {
  const { data } = useData<Pilihan>("pilihan"), [nominal, setNominal] = useState<number | null>(t.nominal), [tanggal, setTanggal] = useState(hariIni()), [rek, setRek] = useState(t.rekening), [sibuk, simpan] = useSimpan(), masuk = t.jenis === "masuk";
  return <Jendela buka tutup={tutup} judul={masuk ? "Sudah diterima?" : "Sudah dibayar?"} lebar="md:max-w-md" kaki={<><Tombol gaya="garis" onClick={tutup}>Batal</Tombol><Tombol sibuk={sibuk} disabled={!nominal || !data} ikon={<Check />} onClick={async () => { if (await simpan("transaksi_selesaikan", { id: t.id, tanggal, nominal, rekening: rek }, `${t.nama} ${masuk ? "sudah diterima" : "sudah dibayar"}.`)) tutup(); }}>{masuk ? "Tandai diterima" : "Tandai dibayar"}</Tombol></>}>{data ? <div className="space-y-4"><p className="font-semibold">{t.nama}</p><Isian label="Nominal sebenarnya"><Uang nilai={nominal} ubah={setNominal} label="Nominal sebenarnya" /></Isian><Isian label={masuk ? "Masuk ke" : "Dibayar dari"}><PilihRek label="Rekening" nilai={data.rekening.some((r) => r.id === rek) ? rek : ""} ubah={setRek} daftar={data.rekening} /></Isian><Isian label="Tanggal"><input type="date" className="isian" value={tanggal} max={hariIni()} onChange={(e) => e.target.value && setTanggal(e.target.value)} /></Isian></div> : <Memuat />}</Jendela>;
}
