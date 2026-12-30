import "server-only";
import { Pool, types, type PoolClient } from "pg";
types.setTypeParser(20, Number); types.setTypeParser(1700, Number); types.setTypeParser(1082, (s) => s);
const g = globalThis as unknown as { kolam?: Pool };
export class Pesan extends Error { constructor(m: string, public kode = "SALAH", public status = 400) { super(m); } }
function kolam() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Pesan("DATABASE_URL belum diisi di pengaturan Vercel.", "SETEL", 503);
  // Neon mewajibkan koneksi terenkripsi; sertifikatnya diperiksa.
  const u = new URL(url), lokal = ["localhost", "127.0.0.1"].includes(u.hostname);
  u.searchParams.delete("sslmode"); u.searchParams.delete("channel_binding");
  return (g.kolam ??= new Pool({ connectionString: u.toString(), ssl: lokal ? undefined : { rejectUnauthorized: true }, max: 4, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 15_000 }));
}
export type Q = <T = Record<string, unknown>>(sql: string, isi?: unknown[]) => Promise<T[]>;
export const q: Q = async (sql, isi) => (await kolam().query(sql, isi)).rows as never;
/** Semua perubahan di dalam fn tersimpan bersama atau batal bersama. */
export async function tx<T>(fn: (q: Q) => Promise<T>): Promise<T> {
  const c: PoolClient = await kolam().connect();
  try { await c.query("begin"); const r = await fn((async (s: string, i?: unknown[]) => (await c.query(s, i)).rows) as Q); await c.query("commit"); return r; }
  catch (e) { await c.query("rollback").catch(() => {}); throw e; } finally { c.release(); }
}
export const satu = async <T = Record<string, unknown>>(qq: Q, sql: string, isi?: unknown[]) => (await qq<T>(sql, isi))[0] as T | undefined;
