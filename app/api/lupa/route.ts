import { Pesan, q, satu, tx } from "@/lib/server/db";
import { acak, bolehCoba, catatGagal, cocok, hapusGagal, ip, keluarkanSemua, kodePulih, rute } from "@/lib/server/sesi";
import { cekSandi } from "@/lib/server/tulis";
/** Lupa password memakai kode pemulihan yang disimpan pengguna, karena aplikasi ini tidak mengirim email. */
export const POST = rute(async (p) => {
  const n = String(p.nama ?? "").trim().toLowerCase().slice(0, 120), alamat = await ip(); await bolehCoba(`p:${n}`, alamat);
  const u = await satu<{ id: string; pulih: string | null }>(q, "select id, pulih from pengguna where (username = $1 or email = $1) and aktif", [n]);
  const h = String(p.kode ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16).replace(/(.{4})(?=.)/g, "$1-");
  if (!u?.pulih || !(await cocok(h, u.pulih))) { await catatGagal(`p:${n}`, alamat); throw new Pesan("Username atau kode pemulihan salah."); }
  const sandi = await acak(cekSandi(p.sandi)), baru = kodePulih(), hash = await acak(baru);
  await tx(async (qq) => { await qq("update pengguna set sandi = $2, pulih = $3 where id = $1", [u.id, sandi, hash]); await keluarkanSemua(qq, u.id); });
  await hapusGagal(`p:${n}`); await hapusGagal(`u:${n}`); return { kode: baru };
});
