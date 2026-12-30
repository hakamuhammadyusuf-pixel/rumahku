"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AlertTriangle, CheckCircle2, LoaderCircle, X } from "lucide-react";
import { Galat as GalatApi, panggil, pesanGalat, segarkan } from "@/lib/api";
import { akhirBulan, hariIni, PERIODE, periode, type Periode } from "@/lib/tanggal";

/* ---------- Pemberitahuan singkat ---------- */
type Pesan = { id: number; teks: string; jenis: "ok" | "galat" };
const Kabar = createContext<(teks: string, jenis?: "ok" | "galat") => void>(() => {});
export const useKabar = () => useContext(Kabar);
export function Pemberitahuan({ children }: { children: React.ReactNode }) {
  const [daftar, set] = useState<Pesan[]>([]);
  const kabari = useCallback((teks: string, jenis: "ok" | "galat" = "ok") => {
    const id = Date.now() + Math.random();
    set((d) => [...d.slice(-2), { id, teks, jenis }]);
    setTimeout(() => set((d) => d.filter((x) => x.id !== id)), jenis === "ok" ? 4000 : 8000);
  }, []);
  return (
    <Kabar.Provider value={kabari}>
      {children}
      <div aria-live="polite" className="tanpa-cetak pointer-events-none fixed inset-x-3 top-[max(.75rem,env(safe-area-inset-top))] z-[100] flex flex-col items-center gap-2 md:inset-x-auto md:right-5">
        {daftar.map((p) => (
          <div key={p.id} popover="manual" ref={(el) => { try { el?.showPopover(); } catch { /* peramban lama */ } }}
            className={`pointer-events-auto static m-0 flex w-full max-w-md [&:popover-open]:w-auto items-start gap-2.5 rounded-xl border bg-kartu p-3.5 text-[15px] text-tinta shadow-[var(--bayang)] ${p.jenis === "ok" ? "border-baik" : "border-buruk"} [&:popover-open]:fixed [&:popover-open]:inset-x-3 [&:popover-open]:top-[max(.75rem,env(safe-area-inset-top))] [&:popover-open]:mx-auto md:[&:popover-open]:left-auto md:[&:popover-open]:right-5 md:[&:popover-open]:mx-0`}>
            {p.jenis === "ok" ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-baik" /> : <AlertTriangle className="mt-0.5 size-5 shrink-0 text-buruk" />}
            <span className="flex-1">{p.teks}</span>
            <button aria-label="Tutup pemberitahuan" onClick={() => set((d) => d.filter((x) => x.id !== p.id))}><X className="size-5 text-pudar" /></button>
          </div>
        ))}
      </div>
    </Kabar.Provider>
  );
}

/* ---------- Tombol ---------- */
const GAYA = {
  utama: "bg-utama text-diatas hover:bg-utama2 shadow-[var(--bayang)]",
  garis: "border border-garis2 bg-kartu text-tinta hover:bg-lembut",
  polos: "text-utama hover:bg-lembut",
  bahaya: "bg-buruk text-diatas hover:opacity-90",
};
export function Tombol({ gaya = "utama", sibuk, ikon, className = "", children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { gaya?: keyof typeof GAYA; sibuk?: boolean; ikon?: React.ReactNode }) {
  return (
    <button type="button" {...p} disabled={p.disabled || sibuk}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-semibold transition-[background-color,transform] active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-55 [&_svg]:size-[18px] [&_svg]:shrink-0 ${GAYA[gaya]} ${className}`}>
      {sibuk ? <LoaderCircle className="animate-spin" /> : ikon}{children}
    </button>
  );
}

/* ---------- Jendela dialog ---------- */
export function Jendela({ buka, tutup, judul, children, kaki, lebar = "md:max-w-lg" }: { buka: boolean; tutup: () => void; judul: string; children: React.ReactNode; kaki?: React.ReactNode; lebar?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (buka && !d.open) d.showModal();
    if (!buka && d.open) d.close();
  }, [buka]);
  if (!buka) return null;
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); tutup(); }} onClick={(e) => { if (e.target === ref.current) tutup(); }} aria-label={judul}
      className={`mb-0 w-full max-w-none overflow-hidden rounded-t-[1.75rem] border border-garis bg-kartu p-0 text-tinta shadow-[var(--bayang)] md:mb-auto md:rounded-[1.75rem] ${lebar}`}>
      <div className="flex max-h-[88dvh] flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-garis py-3 pl-5 pr-3">
          <h2 className="text-xl">{judul}</h2>
          <button aria-label="Tutup" onClick={tutup} className="grid size-11 place-items-center rounded-lg hover:bg-lembut"><X className="size-5" /></button>
        </div>
        <div className="relative min-h-0 overflow-y-auto overscroll-contain p-5">{children}</div>
        {kaki && <div className="flex flex-col-reverse gap-2 border-t border-garis p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">{kaki}</div>}
      </div>
    </dialog>
  );
}

/* ---------- Isian ---------- */
export function Isian({ label, bantuan, children }: { label: string; bantuan?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[15px] font-semibold">{label}</span>
      {children}
      {bantuan && <span className="mt-1 block text-sm text-pudar">{bantuan}</span>}
    </label>
  );
}
export function Pilih<T extends string | number>({ nilai, ubah, pilihan, label, className = "" }: { nilai: T; ubah: (v: T) => void; pilihan: { nilai: T; teks: string }[]; label: string; className?: string }) {
  return (
    <select aria-label={label} className={`isian w-auto pr-8 ${className}`} value={nilai} onChange={(e) => ubah((typeof nilai === "number" ? Number(e.target.value) : e.target.value) as T)}>
      {pilihan.map((p) => <option key={p.nilai} value={p.nilai}>{p.teks}</option>)}
    </select>
  );
}
export function Tab<T extends string>({ nilai, ubah, pilihan, label }: { nilai: T; ubah: (v: T) => void; pilihan: { nilai: T; teks: string }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-lembut p-1">
      {pilihan.map((p) => (
        <button key={p.nilai} aria-pressed={nilai === p.nilai} onClick={() => ubah(p.nilai)}
          className={`min-h-10 flex-1 whitespace-nowrap rounded-lg px-4 text-[15px] font-semibold transition-colors ${nilai === p.nilai ? "bg-kartu text-tinta shadow-sm" : "text-pudar hover:text-tinta"}`}>{p.teks}</button>
      ))}
    </div>
  );
}

/* ---------- Keadaan halaman ---------- */
export const Memuat = ({ tinggi = "h-64" }: { tinggi?: string }) => <div role="status" aria-label="Memuat" className={`animate-pulse rounded-2xl bg-lembut ${tinggi}`} />;
export function Galat({ galat, ulang }: { galat: unknown; ulang: () => void }) {
  return (
    <div role="alert" className="panel flex flex-col items-start gap-3 border-buruk p-5">
      <p>{pesanGalat(galat)}</p><Tombol gaya="garis" onClick={ulang}>Coba lagi</Tombol>
    </div>
  );
}
export const Kosong = ({ children }: { children: React.ReactNode }) => <div className="rounded-2xl border border-dashed border-garis2 px-5 py-10 text-center text-pudar">{children}</div>;
export function Judul({ teks, anak, children }: { teks: string; anak?: string; children?: React.ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 sm:pr-16">
      <div className="max-sm:pr-16"><h1 className="text-3xl leading-tight md:text-[2.1rem]">{teks}</h1>{anak && <p className="mt-1 text-pudar">{anak}</p>}</div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

/* ---------- Tambahan untuk uang, periode, dan daftar ---------- */
/** Isian nominal: titik ribuan muncul otomatis saat mengetik. */
export function Uang({ nilai, ubah, label, className = "", ...p }: { nilai: number | null; ubah: (n: number | null) => void; label?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return <span className="relative block"><span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-pudar">Rp</span><input {...p} aria-label={label} inputMode="numeric" className={`isian pl-9 ${className}`} value={nilai === null ? "" : nilai.toLocaleString("id-ID")} onChange={(e) => { const s = e.target.value.replace(/\D/g, "").slice(0, 12); ubah(s ? Number(s) : null); }} /></span>;
}
/** Isian jumlah yang boleh desimal (koma atau titik). */
export function Jumlah({ nilai, ubah, label, className = "", ...p }: { nilai: string; ubah: (s: string) => void; label: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return <input {...p} aria-label={label} inputMode="decimal" className={`isian ${className}`} value={nilai} onChange={(e) => ubah(e.target.value.replace(/[^\d.,]/g, ""))} />;
}
export function PilihPeriode({ nilai, ubah }: { nilai: Periode; ubah: (p: Periode) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Pilih label="Periode" nilai={nilai.jenis} ubah={(j) => ubah(periode(j, nilai))} pilihan={PERIODE.map(([n, t]) => ({ nilai: n as string, teks: t }))} />
      {nilai.jenis === "khusus" && <><input type="date" aria-label="Dari tanggal" className="isian w-auto" value={nilai.dari} max={hariIni()} onChange={(e) => e.target.value && ubah({ ...nilai, dari: e.target.value, sampai: e.target.value > nilai.sampai ? e.target.value : nilai.sampai })} /><span className="text-pudar">sampai</span><input type="date" aria-label="Sampai tanggal" className="isian w-auto" value={nilai.sampai} min={nilai.dari} max={hariIni()} onChange={(e) => e.target.value && ubah({ ...nilai, sampai: e.target.value })} /></>}
    </div>
  );
}
export const Tabel = ({ kepala, children, kaki }: { kepala: (string | [string, "kanan"])[]; children: React.ReactNode; kaki?: React.ReactNode }) => (
  <div className="panel overflow-x-auto" tabIndex={0} role="region" aria-label="Tabel"><table className="w-full border-separate border-spacing-0 text-[15px] [&_td]:border-t [&_td]:border-garis [&_td]:px-3 [&_td]:py-2.5 [&_tfoot_td]:border-t-2 [&_tfoot_td]:border-garis2 [&_tfoot_td]:font-bold"><thead><tr>{kepala.map((k, i) => <th key={i} className={`whitespace-nowrap bg-lembut px-3 py-2.5 text-sm font-semibold ${Array.isArray(k) ? "text-right" : "text-left"}`}>{Array.isArray(k) ? k[0] : k}</th>)}</tr></thead><tbody>{children}</tbody>{kaki && <tfoot>{kaki}</tfoot>}</table></div>
);
export const Angka = ({ label, nilai, catatan, warna }: { label: string; nilai: string; catatan?: string; warna?: string }) => <div className="flex min-w-0 flex-col-reverse justify-end"><dt className="text-[15px] leading-snug text-pudar">{label}{catatan && <span className="block text-sm">{catatan}</span>}</dt><dd className={`text-xl font-bold leading-tight md:text-2xl ${warna ?? ""}`}>{nilai}</dd></div>;
export const Tanda = ({ jenis = "biasa", children }: { jenis?: "baik" | "awas" | "buruk" | "biasa"; children: React.ReactNode }) => <span className={`inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-sm font-semibold ${{ baik: "bg-mint text-tinta", awas: "bg-emaslembut text-awas", buruk: "bg-buruklembut text-buruk", biasa: "bg-lembut text-pudar" }[jenis]}`}>{children}</span>;

/** Pertanyaan ya atau tidak. Mengembalikan true bila disetujui. */
const Tanya = createContext<(p: { judul: string; isi: string; ya: string; bahaya?: boolean }) => Promise<boolean>>(async () => false);
export const useTanya = () => useContext(Tanya);
export function PenanyaYa({ children }: { children: React.ReactNode }) {
  const [t, set] = useState<{ judul: string; isi: string; ya: string; bahaya?: boolean; jawab: (b: boolean) => void } | null>(null), jawab = (b: boolean) => { t?.jawab(b); set(null); };
  return <Tanya.Provider value={useCallback((p) => new Promise<boolean>((ok) => set({ ...p, jawab: ok })), [])}>{children}{t && <Jendela buka tutup={() => jawab(false)} judul={t.judul} lebar="md:max-w-md" kaki={<><Tombol gaya="garis" onClick={() => jawab(false)}>Batal</Tombol><Tombol gaya={t.bahaya ? "bahaya" : "utama"} onClick={() => jawab(true)}>{t.ya}</Tombol></>}><p className="leading-relaxed">{t.isi}</p></Jendela>}</Tanya.Provider>;
}
/** Simpan perubahan: cegah klik berulang, tanyakan bila saldo jadi minus, lalu segarkan layar. */
export function useSimpan() {
  const [sibuk, setSibuk] = useState(false), kabari = useKabar(), tanya = useTanya(), kunci = useRef(false);
  const simpan = useCallback(async <T,>(aksi: string, isi: object, pesan?: string | ((d: T) => string)): Promise<T | true | false> => {
    if (kunci.current) return false; kunci.current = true; setSibuk(true);
    try {
      let d: T; try { d = await panggil<T>(aksi, isi); } catch (e) { if (!(e instanceof GalatApi) || e.kode !== "MINUS") throw e; if (!(await tanya({ judul: "Cek saldonya dulu", isi: e.message, ya: "Tetap simpan" }))) return false; d = await panggil<T>(aksi, { ...isi, izinkanMinus: true }); }
      if (pesan) kabari(typeof pesan === "string" ? pesan : pesan(d)); segarkan(); return d ?? true;
    } catch (e) { kabari(pesanGalat(e), "galat"); return false; } finally { kunci.current = false; setSibuk(false); }
  }, [kabari, tanya]);
  return [sibuk, simpan] as const;
}
/** Ilustrasi 3D. Hanya hiasan, jadi tidak dibacakan pembaca layar. */
export const Tiga = ({ nama, ukuran = 96, className = "" }: { nama: string; ukuran?: number; className?: string }) => <Image src={`/3d/${nama}.webp`} alt="" width={nama === "utama" ? Math.round(ukuran * 1.18) : ukuran} height={ukuran} unoptimized priority={ukuran > 150} className={`select-none object-contain drop-shadow-[0_14px_16px_rgb(38_64_48/.2)] ${className}`} draggable={false} />;
export const Kosong3 = ({ nama, judul, children, tombol }: { nama: string; judul: string; children: React.ReactNode; tombol?: React.ReactNode }) => <div className="panel flex flex-col items-center gap-4 px-6 py-10 text-center"><Tiga nama={nama} ukuran={132} /><div className="max-w-sm"><h2 className="text-xl">{judul}</h2><p className="mt-1.5 text-pudar">{children}</p></div>{tombol}</div>;
/** Pita kemajuan. Warna mengikuti keadaan: aman, mendekati batas, lewat. */
export const Pita = ({ nilai, warna = "bg-utama", label }: { nilai: number; warna?: string; label: string }) => <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.max(0, Math.round(nilai * 100)))} className="h-3 overflow-hidden rounded-full bg-lembut shadow-[inset_0_1px_3px_rgb(38_64_48/.16)]"><div className={`isi-pita h-full rounded-full ${warna}`} style={{ width: `${Math.min(100, Math.max(0, nilai * 100))}%` }} /></div>;
export const Saklar = ({ nilai, ubah, label, bantuan, mati }: { nilai: boolean; ubah: (b: boolean) => void; label: string; bantuan?: string; mati?: boolean }) => <label className={`relative flex items-center justify-between gap-4 ${mati ? "opacity-60" : "cursor-pointer"}`}><span><span className="block text-[15px] font-semibold">{label}</span>{bantuan && <span className="mt-0.5 block text-sm text-pudar">{bantuan}</span>}</span><input type="checkbox" role="switch" checked={nilai} disabled={mati} onChange={(e) => ubah(e.target.checked)} className="peer sr-only" /><span aria-hidden className="relative h-8 w-13 shrink-0 rounded-full bg-garis2 transition-colors after:absolute after:left-1 after:top-1 after:size-6 after:rounded-full after:bg-kartu after:shadow after:transition-transform peer-checked:bg-utama peer-checked:after:translate-x-5 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-emas2" /></label>;
export { akhirBulan };
