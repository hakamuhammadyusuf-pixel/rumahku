import "server-only";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "crypto";
import { gunzipSync, gzipSync } from "zlib";
import { Pesan, q, tx } from "./db";
import { jejak, wajibOwner, type P } from "./alat";
import type { Saya } from "./sesi";
import { VERSI } from "./skema";
/** Urutan ini juga urutan memasukkan kembali. Foto bukti dan sesi login tidak ikut. */
const TABEL = ["meta", "pengguna", "rekening", "kategori", "target", "utang", "berulang", "transaksi", "setoran", "anggaran", "anggaran_kategori", "jejak"];
const kunci = (k: string, g: Buffer) => scryptSync(k, g, 32);
/** Isi cadangan dikunci dengan KODE_PEMASANGAN, karena di dalamnya juga ada transaksi pribadi semua anggota. */
export async function cadangkan(u: Saya) {
  wajibOwner(u); const d: Record<string, unknown> = {}; await tx(async (qq) => { await qq("set transaction isolation level repeatable read, read only"); for (const t of TABEL) d[t] = (await qq<{ j: unknown }>(`select coalesce(json_agg(x), '[]') as j from ${t} x`))[0].j; });
  const g = randomBytes(16), iv = randomBytes(12), c = createCipheriv("aes-256-gcm", kunci(process.env.KODE_PEMASANGAN ?? "", g), iv), isi = Buffer.concat([c.update(gzipSync(JSON.stringify({ versi: VERSI, d }))), c.final()]);
  await jejak(q, u, "Mengunduh cadangan data"); return { isi: Buffer.concat([Buffer.from("RMHK1"), g, iv, c.getAuthTag(), isi]).toString("base64") };
}
export async function pulihkan(u: Saya, p: P) {
  wajibOwner(u); const b = Buffer.from(typeof p.isi === "string" ? p.isi : "", "base64"); if (b.subarray(0, 5).toString() !== "RMHK1") throw new Pesan("File ini bukan cadangan Rumahku.");
  let d: Record<string, Record<string, unknown>[]>;
  try { const k = createDecipheriv("aes-256-gcm", kunci(typeof p.kode === "string" && p.kode ? p.kode : process.env.KODE_PEMASANGAN ?? "", b.subarray(5, 21)), b.subarray(21, 33)); k.setAuthTag(b.subarray(33, 49)); const j = JSON.parse(gunzipSync(Buffer.concat([k.update(b.subarray(49)), k.final()])).toString()); if (j.versi > VERSI) throw new Pesan("Cadangan ini dibuat oleh versi aplikasi yang lebih baru."); d = j.d; }
  catch (e) { if (e instanceof Pesan) throw e; throw new Pesan("Cadangan tidak bisa dibuka. Pastikan KODE_PEMASANGAN sama dengan saat cadangan dibuat."); }
  await tx(async (qq) => {
    await qq(`truncate ${TABEL.join(", ")}, bukti, sesi, notif_baca restart identity cascade`);
    for (const t of TABEL) if (d[t]?.length) { const r = t === "transaksi" ? [...d[t]].sort((a, z) => Number(!!a.induk) - Number(!!z.induk)) : d[t]; for (let i = 0; i < r.length; i += 1000) await qq(`insert into ${t} ${t === "jejak" ? "overriding system value " : ""}select * from json_populate_recordset(null::${t}, $1::json)`, [JSON.stringify(r.slice(i, i + 1000))]); }
    await qq("select setval(pg_get_serial_sequence('jejak', 'id'), coalesce((select max(id) from jejak), 1))");
    await qq("insert into jejak (pengguna, teks) values ((select id from pengguna where id = $1), 'Memulihkan data dari cadangan')", [u.id]);
  });
}
