"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Bell, CalendarClock, ChartPie, Goal, HandCoins, House, LogOut, Menu, Plus, Settings, Wallet, FileChartColumn } from "lucide-react";
import { kirim, panggil, segarkan, useData } from "@/lib/api";
import type { Notif, Trx } from "@/lib/tipe";
import { pasangTema } from "@/lib/tema";
import { FormTransaksi } from "./FormTransaksi";
import { useSaya } from "./Sesi";
import { Jendela, PenanyaYa, Tiga } from "./ui";
const MENU = [["/", "Beranda", House], ["/pengeluaran", "Pengeluaran", ArrowUpRight], ["/pemasukan", "Pemasukan", ArrowDownLeft], ["/rekening", "Rekening", Wallet], ["/anggaran", "Anggaran", ChartPie], ["/target", "Target tabungan", Goal], ["/utang", "Utang & cicilan", HandCoins], ["/tagihan", "Tagihan & jadwal", CalendarClock], ["/laporan", "Laporan", FileChartColumn], ["/pengaturan", "Pengaturan", Settings]] as const;
type Buka = { jenis?: "masuk" | "keluar" | "transfer"; ubah?: Trx; utang?: string; rekening?: string };
const Catat = createContext<(b?: Buka) => void>(() => {});
export const useCatat = () => useContext(Catat);
const WARNA = { awas: "bg-pita", buruk: "bg-buruk", baik: "bg-baik", info: "bg-garis2" };
function Lonceng() {
  const { data } = useData<Notif[]>("notifikasi"), [buka, setBuka] = useState(false), baru = data?.filter((n) => n.baru) ?? [];
  const tutup = useCallback(() => { setBuka(false); if (baru.length) panggil("notif_baca", { kunci: baru.map((n) => n.kunci) }).then(segarkan, () => {}); }, [baru]);
  return <><button onClick={() => setBuka(true)} aria-label={baru.length ? `Pemberitahuan, ${baru.length} baru` : "Pemberitahuan"} className="kaca relative grid size-12 place-items-center rounded-2xl"><Bell className="size-5" />{baru.length > 0 && <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-utama px-1 text-xs font-bold leading-5 text-diatas">{baru.length}</span>}</button>
    <Jendela buka={buka} tutup={tutup} judul="Pemberitahuan">{data?.length ? <ul className="-my-3 divide-y divide-garis">{data.map((n) => <li key={n.kunci}><Link href={n.ke} onClick={tutup} className="flex items-start gap-3 py-3.5"><span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${WARNA[n.jenis]}`} /><span className="min-w-0"><span className={`block ${n.baru ? "font-bold" : "font-medium"}`}>{n.judul}</span><span className="block text-sm text-pudar">{n.isi}</span></span></Link></li>)}</ul> : <div className="flex flex-col items-center gap-3 py-4 text-center"><Tiga nama="kalender" ukuran={100} /><p className="text-pudar">Belum ada yang perlu diperhatikan. Semuanya aman.</p></div>}</Jendela></>;
}
export function Kerangka({ children }: { children: React.ReactNode }) {
  const jalur = usePathname(), router = useRouter(), saya = useSaya(), [form, setForm] = useState<(Buka & { n: number }) | null>(null), [lain, setLain] = useState(false);
  const catat = useCallback((b: Buka = {}) => setForm({ ...b, n: Date.now() }), []);
  const boleh = MENU.filter(([h]) => (h !== "/anggaran" || saya.lihat_anggaran) && (h !== "/laporan" || (saya.lihat_laporan && saya.lihat_saldo))), aktif = (h: string) => (h === "/" ? jalur === "/" : jalur.startsWith(h));
  const keluar = async () => { await kirim("/api/keluar", {}).catch(() => {}); segarkan(); router.replace("/masuk"); };
  useEffect(() => { pasangTema(); const m = matchMedia("(prefers-color-scheme: dark)"), f = () => pasangTema(); m.addEventListener("change", f); if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {}); return () => m.removeEventListener("change", f); }, []);
  const bawah = [MENU[0], MENU[1], null, saya.lihat_anggaran ? MENU[4] : MENU[3]] as const;
  return <PenanyaYa><Catat.Provider value={catat}>
    <a href="#isi" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-kartu focus:p-3">Langsung ke isi</a>
    <aside className="tanpa-cetak kaca fixed inset-y-4 left-4 z-30 hidden w-60 flex-col rounded-[1.75rem] p-4 lg:flex">
      <Link href="/" className="mb-5 flex items-center gap-2.5 px-1"><Tiga nama="rumah" ukuran={46} /><span className="leading-tight"><span className="block text-lg font-extrabold tracking-tight">Rumahku</span><span className="block text-sm text-pudar">{saya.keluarga}</span></span></Link>
      <nav aria-label="Menu utama" className="-mx-1 flex-1 space-y-1 overflow-y-auto px-1">{boleh.map(([h, n, I]) => <Link key={h} href={h} aria-current={aktif(h) ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition-colors ${aktif(h) ? "bg-utama text-diatas" : "text-pudar hover:bg-lembut hover:text-tinta"}`}><I className="size-5 shrink-0" />{n}</Link>)}</nav>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-garis pt-3"><div className="min-w-0"><p className="truncate font-semibold">{saya.nama}</p><p className="text-sm text-pudar">{saya.peran === "owner" ? "Owner" : "Anggota keluarga"}</p></div><button onClick={keluar} aria-label="Keluar" className="grid size-11 place-items-center rounded-xl text-pudar hover:bg-lembut hover:text-tinta"><LogOut className="size-5" /></button></div>
    </aside>
    <div className="tanpa-cetak pointer-events-none fixed inset-x-0 top-[max(.9rem,env(safe-area-inset-top))] z-20 lg:pl-68"><div className="mx-auto flex max-w-[76rem] justify-end px-4 lg:px-8"><div className="pointer-events-auto"><Lonceng /></div></div></div>
    <div className="lg:pl-68"><main id="isi" key={jalur} className="halaman mx-auto max-w-[76rem] px-4 pb-32 pt-[max(1rem,env(safe-area-inset-top))] lg:px-8 lg:pb-28 lg:pt-6">{children}</main></div>
    <button onClick={() => catat(jalur === "/pemasukan" ? { jenis: "masuk" } : {})} className="tanpa-cetak fixed bottom-8 right-8 z-30 hidden min-h-14 items-center gap-2 rounded-2xl bg-utama px-5 font-bold text-diatas shadow-[0_16px_30px_-10px_rgb(38_90_60/.6)] transition-transform hover:-translate-y-0.5 active:scale-95 lg:flex"><Plus className="size-5" />Catat</button>
    <nav aria-label="Menu bawah" className="tanpa-cetak kaca fixed inset-x-3 bottom-[max(.75rem,env(safe-area-inset-bottom))] z-30 grid grid-cols-5 rounded-[1.6rem] p-1.5 lg:hidden">
      {bawah.map((m) => m ? <Link key={m[0]} href={m[0]} aria-current={aktif(m[0]) ? "page" : undefined} className={`flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold tracking-tight ${aktif(m[0]) ? "bg-mint text-tinta" : "text-pudar"}`}>{(() => { const I = m[2]; return <I className="size-5" />; })()}{m[1]}</Link>
        : <button key="tambah" onClick={() => catat(jalur === "/pemasukan" ? { jenis: "masuk" } : {})} aria-label="Catat transaksi" className="mx-auto -mt-6 grid size-16 place-items-center rounded-full bg-utama text-diatas shadow-[0_14px_24px_-8px_rgb(38_90_60/.65)] transition-transform active:scale-90"><Plus className="size-7" /></button>)}
      <button onClick={() => setLain(true)} className={`flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold tracking-tight ${!bawah.some((m) => m && aktif(m[0])) ? "bg-mint text-tinta" : "text-pudar"}`}><Menu className="size-5" />Lainnya</button>
    </nav>
    <Jendela buka={lain} tutup={() => setLain(false)} judul={saya.keluarga}><nav aria-label="Menu lainnya" className="grid grid-cols-2 gap-2.5">{boleh.filter(([h]) => !bawah.some((m) => m?.[0] === h)).map(([h, n, I]) => <Link key={h} href={h} onClick={() => setLain(false)} className="flex min-h-16 items-center gap-3 rounded-2xl bg-lembut px-4 font-semibold"><I className="size-5 shrink-0 text-utama" />{n}</Link>)}<button onClick={keluar} className="flex min-h-16 items-center gap-3 rounded-2xl bg-lembut px-4 text-left font-semibold"><LogOut className="size-5 shrink-0 text-utama" />Keluar</button></nav></Jendela>
    {form && <FormTransaksi key={form.n} {...form} tutup={() => setForm(null)} />}
  </Catat.Provider></PenanyaYa>;
}
