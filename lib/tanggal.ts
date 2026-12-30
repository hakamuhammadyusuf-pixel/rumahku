export const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
export const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const urai = (t: string) => new Date(t + "T00:00:00Z");
/** Tanggal hari ini menurut WIB, bentuk YYYY-MM-DD. */
export const hariIni = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
export const tambahHari = (t: string, n: number) => new Date(urai(t).getTime() + n * 864e5).toISOString().slice(0, 10);
export const awalBulan = (t: string) => t.slice(0, 8) + "01";
export const akhirBulan = (t: string) => new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7), 0)).toISOString().slice(0, 10);
export const panjang = (t: string) => `${HARI[urai(t).getUTCDay()]}, ${sedang(t)}`;
export const sedang = (t: string) => `${+t.slice(8, 10)} ${BULAN[+t.slice(5, 7) - 1]} ${t.slice(0, 4)}`;
export const pendek = (t: string) => `${+t.slice(8, 10)} ${BULAN[+t.slice(5, 7) - 1].slice(0, 3)}`;
export const namaBulan = (t: string) => `${BULAN[+t.slice(5, 7) - 1]} ${t.slice(0, 4)}`;
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", ...o });
export const jam = (iso: string) => fmt({ hour: "2-digit", minute: "2-digit" }).format(new Date(iso)).replace(".", ":");
export const waktu = (iso: string) => `${fmt({ day: "numeric", month: "short", year: "numeric" }).format(new Date(iso))} ${jam(iso)}`;
export function deretHari(dari: string, sampai: string) { const r: string[] = []; for (let t = dari; t <= sampai; t = tambahHari(t, 1)) r.push(t); return r; }

export type Periode = { jenis: string; dari: string; sampai: string };
export const PERIODE = [["hari", "Hari ini"], ["minggu", "Minggu ini"], ["bulan", "Bulan ini"], ["bulanlalu", "Bulan lalu"], ["tahun", "Tahun ini"], ["khusus", "Pilih tanggal"]] as const;
export function periode(jenis: string, lama?: Periode): Periode {
  const t = hariIni(), lalu = tambahHari(awalBulan(t), -1), h = (new Date(t + "T00:00:00Z").getUTCDay() + 6) % 7;
  const [dari, sampai] = ({ hari: [t, t], minggu: [tambahHari(t, -h), tambahHari(t, 6 - h)], bulan: [awalBulan(t), akhirBulan(t)], bulanlalu: [awalBulan(lalu), lalu], tahun: [`${t.slice(0, 4)}-01-01`, `${t.slice(0, 4)}-12-31`] } as Record<string, string[]>)[jenis] ?? [lama?.dari ?? t, lama?.sampai ?? t];
  return { jenis, dari, sampai };
}
export const geserBulan = (t: string, n: number) => new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 10);
export const labelPeriode = (p: { dari: string; sampai: string }) => (p.dari === p.sampai ? panjang(p.dari) : p.dari === awalBulan(p.dari) && p.sampai === akhirBulan(p.dari) ? namaBulan(p.dari) : `${sedang(p.dari)} sampai ${sedang(p.sampai)}`);
export const kapan = (h: number) => (h < 0 ? `lewat ${-h} hari` : h === 0 ? "hari ini" : h === 1 ? "besok" : `${h} hari lagi`);
