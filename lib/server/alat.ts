import "server-only";
import { Pesan, satu, type Q } from "./db";
import type { Saya } from "./sesi";
import { hariIni } from "../tanggal";
export { hariIni } from "../tanggal";
export type P = Record<string, unknown>;
const RE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uid = (v: unknown, nama = "Data"): string => { if (typeof v !== "string" || !RE_ID.test(v)) throw new Pesan(`${nama} belum dipilih.`); return v.toLowerCase(); };
export const uidOpsi = (v: unknown) => (v ? uid(v) : null);
export const teks = (v: unknown, nama: string, maks = 80, wajib = true): string => { const s = typeof v === "string" ? v.trim().replace(/\s+/g, " ") : ""; if (wajib && !s) throw new Pesan(`${nama} belum diisi.`); if (s.length > maks) throw new Pesan(`${nama} terlalu panjang, paling banyak ${maks} huruf.`); return s; };
export const uang = (v: unknown, nama = "Nominal", min = 1): number => { if (typeof v !== "number" || !Number.isSafeInteger(v) || v < min) throw new Pesan(min > 0 ? `${nama} harus lebih dari 0.` : `${nama} tidak valid.`); if (Math.abs(v) > 1e12) throw new Pesan(`${nama} terlalu besar.`); return v; };
export const tgl = (v: unknown, nama = "Tanggal"): string => { if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(+new Date(v + "T00:00:00Z")) || new Date(v + "T00:00:00Z").toISOString().slice(0, 10) !== v || v < "2000-01-01" || v > "2100-12-31") throw new Pesan(`${nama} tidak valid.`); return v; };
export const tglOpsi = (v: unknown, nama?: string) => (v ? tgl(v, nama) : null);
export const pilih = <T extends string>(v: unknown, daftar: readonly T[], nama: string): T => { if (!daftar.includes(v as T)) throw new Pesan(`${nama} belum dipilih.`); return v as T; };
export const ya = (v: unknown) => v === true;
export const rp = (n: number) => `${n < 0 ? "-" : ""}Rp${Math.abs(n).toLocaleString("id-ID")}`;
export const wajibOwner = (u: Saya) => { if (u.peran !== "owner") throw new Pesan("Hanya Owner yang bisa melakukan ini.", "IZIN", 403); };
export const wajib = (boleh: boolean) => { if (!boleh) throw new Pesan("Akun Anda belum diberi izin untuk melihat bagian ini.", "IZIN", 403); };
export const jejak = (q: Q, u: Saya, t: string) => q("insert into jejak (pengguna, teks) values ($1, $2)", [u.id, t]);

export type Rek = { id: string; nama: string; jenis: string; saldo_awal: number; tanggal_awal: string; pemilik: string | null; aktif: boolean };
/** Kunci rekening supaya dua transaksi bersamaan tidak memakai saldo yang sama. */
export async function kunciRekening(q: Q, u: Saya, ids: (string | null)[], bolehNonaktif: string[] = []) {
  const d = await q<Rek>("select * from rekening where id = any($1) order by id for update", [[...new Set(ids.filter(Boolean))]]);
  return (id: string | null, tanggal?: string) => {
    const r = d.find((x) => x.id === id);
    if (!r || (r.pemilik && r.pemilik !== u.id && !bolehNonaktif.includes(r.id))) throw new Pesan("Rekening tidak ditemukan.");
    if (!r.aktif && !bolehNonaktif.includes(r.id)) throw new Pesan(`Rekening ${r.nama} sudah dinonaktifkan.`);
    if (tanggal && tanggal < r.tanggal_awal) throw new Pesan(`Rekening ${r.nama} baru dicatat mulai ${r.tanggal_awal.split("-").reverse().join("/")}. Ubah tanggal saldo awalnya bila perlu.`);
    return r;
  };
}
export const saldo = async (q: Q, id: string) => (await satu<{ saldo: number; alokasi: number }>(q, "select saldo, alokasi from saldo where id = $1", [id]))!;
/** Jalankan perubahan, lalu tanyakan bila saldo jadi minus atau uang target ikut terpakai. */
export async function jagaSaldo<T>(q: Q, u: Saya, ids: (string | null)[], izinkan: boolean, fn: () => Promise<T>): Promise<T> {
  const d = [...new Set(ids.filter((x): x is string => !!x))], awal = await Promise.all(d.map((i) => saldo(q, i))), r = await fn();
  if (!izinkan) for (const [i, id] of d.entries()) {
    const s = await saldo(q, id); if (s.saldo - s.alokasi >= awal[i].saldo - awal[i].alokasi || s.saldo >= Math.max(0, s.alokasi)) continue;
    const n = (await satu<{ nama: string; pemilik: string | null }>(q, "select nama, pemilik from rekening where id = $1", [id]))!, boleh = u.lihat_saldo || n.pemilik === u.id;
    throw new Pesan(s.saldo < 0 ? `Saldo ${n.nama} ${boleh ? `akan menjadi ${rp(s.saldo)}` : "tidak cukup"}. Tetap simpan?` : `Ini memakai uang yang sudah disisihkan untuk target di ${n.nama}${boleh ? ` (kurang ${rp(s.alokasi - s.saldo)})` : ""}. Tetap simpan?`, "MINUS", 409);
  }
  return r;
}
const hariTerakhir = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
/** Tanggal ke-n dari jadwal berulang. Dihitung dari tanggal mulai, jadi tanggal 31 tidak bergeser setelah Februari. */
export function jadwalKe(mulai: string, frek: string, n: number) {
  const [y, m, d] = mulai.split("-").map(Number);
  if (frek === "mingguan") return new Date(Date.UTC(y, m - 1, d + 7 * n)).toISOString().slice(0, 10);
  const b = m - 1 + (frek === "tahunan" ? 12 * n : n), yy = y + Math.floor(b / 12), mm = ((b % 12) + 12) % 12;
  return new Date(Date.UTC(yy, mm, Math.min(d, hariTerakhir(yy, mm)))).toISOString().slice(0, 10);
}
export const belumLewat = (t: string) => t <= hariIni();
