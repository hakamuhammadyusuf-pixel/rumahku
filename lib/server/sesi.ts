import "server-only";
import { createHash, randomBytes, scrypt as sc, timingSafeEqual } from "crypto";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { Pesan, q, satu, type Q } from "./db";
export type Saya = { id: string; username: string; email: string | null; nama: string; peran: "owner" | "anggota"; lihat_saldo: boolean; lihat_anggaran: boolean; lihat_laporan: boolean };
const KUKI = "rumahku_sesi";
const scrypt = (s: string, g: Buffer) => new Promise<Buffer>((ok, no) => sc(s, g, 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? no(e) : ok(k))));
export const acak = async (s: string) => { const g = randomBytes(16); return `${g.toString("hex")}:${(await scrypt(s, g)).toString("hex")}`; };
export async function cocok(s: string, simpan: string) { const [g, h] = simpan.split(":"); const a = await scrypt(s, Buffer.from(g, "hex")), b = Buffer.from(h, "hex"); return a.length === b.length && timingSafeEqual(a, b); }
const sidik = (s: string) => createHash("sha256").update(s).digest("hex");
export const samaRahasia = (a: string, b: string) => timingSafeEqual(Buffer.from(sidik(a)), Buffer.from(sidik(b)));
export const kodePulih = () => { const h = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; return Array.from(randomBytes(16), (b) => h[b % 32]).join("").replace(/(.{4})(?=.)/g, "$1-"); };
export async function bukaSesi(id: string, ingat: boolean) {
  const t = randomBytes(32).toString("base64url"), hari = ingat ? 60 : 1;
  await q("insert into sesi (token, pengguna, sampai) values ($1, $2, now() + make_interval(days => $3))", [sidik(t), id, hari]);
  await q("delete from sesi where sampai < now()");
  (await cookies()).set(KUKI, t, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && !process.env.UJI_TANPA_HTTPS, path: "/", ...(ingat ? { maxAge: hari * 86400 } : {}) });
}
export async function tutupSesi() { const c = await cookies(), t = c.get(KUKI)?.value; if (t) await q("delete from sesi where token = $1", [sidik(t)]); c.delete(KUKI); }
export async function saya(): Promise<Saya> {
  const t = (await cookies()).get(KUKI)?.value;
  const u = t && await satu<Saya>(q, "select p.id, p.username, p.email, p.nama, p.peran, p.lihat_saldo or p.peran = 'owner' as lihat_saldo, p.lihat_anggaran or p.peran = 'owner' as lihat_anggaran, p.lihat_laporan or p.peran = 'owner' as lihat_laporan from sesi s join pengguna p on p.id = s.pengguna where s.token = $1 and s.sampai > now() and p.aktif", [sidik(t)]);
  if (!u) throw new Pesan("Sesi Anda sudah berakhir. Silakan masuk lagi.", "MASUK", 401);
  return u;
}
export const keluarkanSemua = async (qq: Q, id: string, kecualiIni = false) => { const t = kecualiIni ? (await cookies()).get(KUKI)?.value : undefined; await qq("delete from sesi where pengguna = $1 and token <> $2", [id, t ? sidik(t) : ""]); };
/** Batasi tebakan password: 5 kali salah, tunggu 15 menit. */
export async function bolehCoba(...kunci: string[]) { const a = await satu<{ n: number }>(q, "select max(jumlah) as n from percobaan where kunci = any($1) and sampai > now() and jumlah >= case when kunci like 'ip:%' then 30 else 5 end", [kunci]); if (a?.n) throw new Pesan("Terlalu banyak percobaan. Coba lagi 15 menit lagi.", "TUNGGU", 429); }
export async function catatGagal(...kunci: string[]) { for (const k of kunci) await q("insert into percobaan values ($1, 1, now() + interval '15 minutes') on conflict (kunci) do update set jumlah = case when percobaan.sampai < now() then 1 else percobaan.jumlah + 1 end, sampai = now() + interval '15 minutes'", [k]); }
export const hapusGagal = (k: string) => q("delete from percobaan where kunci = $1", [k]);
export const ip = async () => `ip:${(await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "?"}`;
/** Bungkus route: hanya menerima JSON dari halaman aplikasi sendiri, dan galat selalu berupa pesan yang bisa dibaca. */
export const rute = (fn: (isi: Record<string, unknown>) => Promise<unknown>) => async (req: Request) => {
  try {
    const asal = req.headers.get("origin"), host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    if ((asal && new URL(asal).host !== host) || !req.headers.get("content-type")?.startsWith("application/json")) throw new Pesan("Permintaan ditolak.", "TOLAK", 403);
    const isi = await req.json().catch(() => { throw new Pesan("Data yang dikirim tidak terbaca."); });
    return NextResponse.json({ data: (await fn(isi ?? {})) ?? null }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof Pesan) return NextResponse.json({ galat: e.message, kode: e.kode }, { status: e.status });
    const x = e as { code?: string; constraint?: string };
    if (x.code === "42P01") return NextResponse.json({ galat: "Aplikasi belum dipasang.", kode: "PASANG" }, { status: 503 });
    if (x.code === "23505") return NextResponse.json({ galat: "Data dengan nama itu sudah ada.", kode: "GANDA" }, { status: 409 });
    if (x.code === "23503") return NextResponse.json({ galat: "Data ini masih dipakai di catatan lain.", kode: "PAKAI" }, { status: 409 });
    console.error(e);
    if (/^(ECONN|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ERR_INVALID_URL|28P01|28000|3D000)/.test(String((e as { code?: unknown } | null)?.code ?? "")) || (e instanceof Error && /timeout|terminated|password|SASL/i.test(e.message))) return NextResponse.json({ galat: "Database tidak bisa dihubungi. Coba lagi sebentar lagi. Kalau tetap begini, periksa DATABASE_URL di Vercel.", kode: "SERVER" }, { status: 503 });
    return NextResponse.json({ galat: "Ada gangguan di server. Coba lagi sebentar lagi.", kode: "SERVER" }, { status: 500 });
  }
};
