import { Pesan, q, satu } from "@/lib/server/db";
import { acak, bolehCoba, bukaSesi, catatGagal, cocok, hapusGagal, ip, rute } from "@/lib/server/sesi";
let palsu: Promise<string> | undefined;
export const POST = rute(async (p) => {
  const n = String(p.nama ?? "").trim().toLowerCase().slice(0, 120), alamat = await ip(); await bolehCoba(`u:${n}`, alamat);
  const u = await satu<{ id: string; sandi: string; aktif: boolean }>(q, "select id, sandi, aktif from pengguna where username = $1 or email = $1", [n]);
  // Akun yang tidak ada tetap dihitung sama lamanya, supaya username tidak bisa ditebak dari waktu jawab.
  const benar = await cocok(String(p.sandi ?? "").slice(0, 200), u?.sandi ?? (await (palsu ??= acak("tidak-dipakai")))) && !!u;
  if (!benar) { await catatGagal(`u:${n}`, alamat); throw new Pesan("Username, email, atau password salah.", "SALAH", 401); }
  if (!u!.aktif) throw new Pesan("Akun ini sudah dinonaktifkan. Hubungi Owner.", "NONAKTIF", 403);
  await hapusGagal(`u:${n}`); await bukaSesi(u!.id, p.ingat === true);
});
