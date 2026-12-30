import { KATEGORI_AWAL } from "@/lib/kategori";
import { teks } from "@/lib/server/alat";
import { Pesan, q, satu, tx } from "@/lib/server/db";
import { acak, bukaSesi, kodePulih, rute, samaRahasia } from "@/lib/server/sesi";
import { SKEMA, VERSI } from "@/lib/server/skema";
import { cekEmail, cekSandi, cekUsername } from "@/lib/server/tulis";
const terpasang = async () => !!(await satu<{ ada: boolean }>(q, "select to_regclass('public.pengguna') is not null as ada"))!.ada;
export const POST = rute(async (p) => {
  const ada = await terpasang(); if (p.cek) return { terpasang: ada };
  if (ada) throw new Pesan("Aplikasi sudah dipasang. Silakan masuk.", "SUDAH", 409);
  const kode = process.env.KODE_PEMASANGAN ?? ""; if (kode.length < 8) throw new Pesan("KODE_PEMASANGAN belum diisi di pengaturan Vercel, minimal 8 huruf atau angka.", "SETEL", 503);
  if (!samaRahasia(String(p.kode ?? ""), kode)) { await new Promise((r) => setTimeout(r, 1500)); throw new Pesan("Kode pemasangan salah."); }
  const username = cekUsername(p.username), email = cekEmail(p.email), nama = teks(p.nama, "Nama", 40), keluarga = teks(p.keluarga, "Nama keluarga", 40), sandi = await acak(cekSandi(p.sandi)), pulih = kodePulih(), hashPulih = await acak(pulih);
  const id = await tx(async (qq) => {
    await qq("select pg_advisory_xact_lock(778899)"); if ((await qq<{ ada: boolean }>("select to_regclass('public.pengguna') is not null as ada"))[0].ada) throw new Pesan("Aplikasi sudah dipasang. Silakan masuk.", "SUDAH", 409);
    await qq(SKEMA); await qq("insert into meta (versi, nama_keluarga) values ($1, $2)", [VERSI, keluarga]);
    await qq("insert into kategori (jenis, kelompok, nama, urutan) select x->>0, x->>1, x->>2, n from jsonb_array_elements($1::jsonb) with ordinality as t(x, n)", [JSON.stringify(KATEGORI_AWAL)]);
    return (await qq<{ id: string }>("insert into pengguna (username, email, nama, peran, sandi, pulih, lihat_laporan) values ($1,$2,$3,'owner',$4,$5,true) returning id", [username, email, nama, sandi, hashPulih]))[0].id;
  });
  await bukaSesi(id, true); return { kode: pulih };
});
