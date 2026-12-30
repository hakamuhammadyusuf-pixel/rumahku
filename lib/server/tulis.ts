import "server-only";
import { randomUUID } from "crypto";
import { Pesan, satu, tx, type Q } from "./db";
import { acak, cocok, keluarkanSemua, kodePulih, type Saya } from "./sesi";
import { hariIni, jadwalKe, jagaSaldo, jejak, kunciRekening, pilih, rp, saldo, teks, tgl, tglOpsi, uang, uid, uidOpsi, wajibOwner, ya, type P } from "./alat";
type Aksi = (u: Saya, p: P) => Promise<unknown>;
type T = { id: string; jenis: string; tanggal: string; nama: string; nominal: number; rekening: string; tujuan: string | null; status: string; pribadi: boolean; pembuat: string; utang: string | null; induk: string | null; kategori: string | null; berulang: string | null };

async function kategoriSah(q: Q, id: string, jenis: string, lama?: string | null) {
  const k = await satu<{ nama: string; jenis: string; aktif: boolean }>(q, "select nama, jenis, aktif from kategori where id = $1", [id]);
  if (!k || k.jenis !== jenis) throw new Pesan("Kategori belum dipilih."); if (!k.aktif && id !== lama) throw new Pesan(`Kategori ${k.nama} sudah dinonaktifkan.`); return k;
}
async function ambilTransaksi(q: Q, u: Saya, id: string) {
  const t = await satu<T>(q, "select * from transaksi where id = $1 for update", [id]);
  if (!t || (t.pribadi && t.pembuat !== u.id)) throw new Pesan("Transaksi tidak ditemukan. Mungkin sudah dihapus.", "HILANG", 404);
  if (t.pembuat !== u.id && u.peran !== "owner") throw new Pesan("Transaksi ini dicatat orang lain. Hanya pencatatnya atau Owner yang bisa mengubahnya.", "IZIN", 403);
  if (t.induk) throw new Pesan("Biaya admin ini menempel pada transfernya. Ubah dari transfer itu.");
  if (await satu(q, "select 1 from setoran where transaksi = $1", [id])) throw new Pesan("Transfer ini berasal dari setoran target. Ubah atau hapus dari halaman Target.");
  return t;
}
async function sisaUtang(q: Q, u: Saya, id: string) {
  const x = await satu<{ id: string; nama: string; total: number; dibayar_awal: number; pribadi: boolean; pembuat: string }>(q, "select * from utang where id = $1 for update", [id]);
  if (!x || (x.pribadi && x.pembuat !== u.id)) throw new Pesan("Utang tidak ditemukan.", "HILANG", 404);
  const b = (await satu<{ dibayar_app: number }>(q, "select dibayar_app from sisa_utang where id = $1", [id]))!.dibayar_app; return { ...x, sisa: x.total - x.dibayar_awal - b, dibayar: b };
}
async function simpanBukti(q: Q, id: string, v: unknown) {
  if (v === undefined) return; if (v === null) return void await q("delete from bukti where transaksi = $1", [id]);
  const m = typeof v === "string" && /^data:(image\/(?:jpeg|webp|png));base64,([A-Za-z0-9+/=]+)$/.exec(v); if (!m) throw new Pesan("Foto bukti tidak bisa dibaca. Pakai foto JPG atau PNG.");
  const isi = Buffer.from(m[2], "base64"); if (isi.length > 600_000) throw new Pesan("Foto bukti terlalu besar.");
  await q("insert into bukti (transaksi, jenis, isi) values ($1, $2, $3) on conflict (transaksi) do update set jenis = $2, isi = $3", [id, m[1], isi]);
}

const transaksi_simpan: Aksi = (u, p) => tx(async (q) => {
  const id = uid(p.id), ubah = ya(p.ubah), jenis = pilih(p.jenis, ["masuk", "keluar", "transfer"] as const, "Jenis transaksi"), lama = ubah ? await ambilTransaksi(q, u, id) : null;
  if (!ubah) { const a = await satu<{ pembuat: string }>(q, "select pembuat from transaksi where id = $1", [id]); if (a) { if (a.pembuat === u.id) return { id, sudahAda: true }; throw new Pesan("Transaksi tidak dapat disimpan."); } }
  if (lama && lama.jenis !== jenis) throw new Pesan("Jenis transaksi tidak bisa diubah. Hapus lalu catat ulang.");
  const status = p.status === "menunggu" && jenis !== "transfer" ? "menunggu" : "selesai", tanggal = tgl(p.tanggal), nominal = uang(p.nominal);
  if (status === "selesai" && tanggal > hariIni()) throw new Pesan(jenis === "masuk" ? "Tanggalnya belum tiba. Tandai sebagai belum diterima dulu." : jenis === "keluar" ? "Tanggalnya belum tiba. Tandai sebagai belum dibayar dulu." : "Tanggal transfer belum tiba.");
  const rekening = uid(p.rekening, "Rekening"), tujuan = jenis === "transfer" ? uid(p.tujuan, "Rekening tujuan") : null; if (tujuan === rekening) throw new Pesan("Rekening asal dan tujuan tidak boleh sama.");
  const lamaRek = lama ? [lama.rekening, lama.tujuan].filter((x): x is string => !!x) : [];
  const cari = await kunciRekening(q, u, [rekening, tujuan, ...lamaRek], lamaRek), r = cari(rekening, tanggal), r2 = tujuan ? cari(tujuan, tanggal) : null;
  const kategori = jenis === "transfer" ? null : uid(p.kategori, "Kategori"), k = kategori ? await kategoriSah(q, kategori, jenis, lama?.kategori) : null;
  const pencatat = lama?.pembuat ?? u.id, pribadi = jenis === "transfer" ? !!(r.pemilik && r2!.pemilik) : !!r.pemilik || (ya(p.pribadi) && pencatat === u.id) || (!!lama?.pribadi && ya(p.pribadi));
  const utang = jenis === "keluar" ? (lama?.utang ?? uidOpsi(p.utang)) : null, nama = teks(p.nama, "Nama", 80, false) || (jenis === "transfer" ? "Transfer antar rekening" : k!.nama);
  if (utang) { const s = await sisaUtang(q, u, utang), bisa = s.sisa + (lama?.status === "selesai" ? lama.nominal : 0); if (nominal > bisa) throw new Pesan(`Sisa utang ${s.nama} tinggal ${rp(bisa)}.`); if (s.pribadi && !pribadi) throw new Pesan("Utang ini pribadi, jadi pembayarannya juga harus ditandai pribadi."); }
  const waktu = teks(p.waktu, "Waktu", 5, false); if (waktu && !/^([01]\d|2[0-3]):[0-5]\d$/.test(waktu)) throw new Pesan("Waktu tidak valid.");
  const isi = [id, jenis, tanggal, waktu, nama, kategori, nominal, rekening, tujuan, teks(p.sumber, "Sumber", 80, false), teks(p.metode, "Metode", 40, false), teks(p.catatan, "Catatan", 500, false), status, pribadi, utang];
  const biaya = jenis === "transfer" && p.biaya ? uang(p.biaya, "Biaya admin") : 0;
  await jagaSaldo(q, u, [rekening, tujuan, ...lamaRek], ya(p.izinkanMinus), async () => {
    if (lama) { await q("update transaksi set jenis=$2, tanggal=$3, waktu=$4, nama=$5, kategori=$6, nominal=$7, rekening=$8, tujuan=$9, sumber=$10, metode=$11, catatan=$12, status=$13, pribadi=$14, utang=$15, diubah=now() where id=$1", isi); await q("delete from transaksi where induk = $1", [id]); }
    else await q("insert into transaksi (id, jenis, tanggal, waktu, nama, kategori, nominal, rekening, tujuan, sumber, metode, catatan, status, pribadi, utang, pembuat) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)", [...isi, u.id]);
    if (biaya) { const b = await satu<{ id: string }>(q, "select id from kategori where jenis = 'keluar' order by (nama = 'Biaya admin') desc, (kelompok = 'Lainnya') desc, urutan limit 1"); await q("insert into transaksi (id, jenis, tanggal, waktu, nama, kategori, nominal, rekening, pribadi, pembuat, induk) values ($1,'keluar',$2,$3,'Biaya admin transfer',$4,$5,$6,$7,$8,$9)", [randomUUID(), tanggal, waktu, b!.id, biaya, rekening, !!r.pemilik, pencatat, id]); }
  });
  await simpanBukti(q, id, p.bukti);
  if (!pribadi) await jejak(q, u, `${lama ? "Mengubah" : "Mencatat"} ${jenis === "masuk" ? "pemasukan" : jenis === "keluar" ? "pengeluaran" : "transfer"} ${nama} ${rp(nominal)}${lama && lama.nominal !== nominal ? ` (sebelumnya ${rp(lama.nominal)})` : ""}`);
  return { id };
});
const transaksi_hapus: Aksi = (u, p) => tx(async (q) => {
  const t = await ambilTransaksi(q, u, uid(p.id)); await kunciRekening(q, u, [t.rekening, t.tujuan]);
  await jagaSaldo(q, u, [t.rekening, t.tujuan], ya(p.izinkanMinus), () => q("delete from transaksi where id = $1", [t.id]));
  if (!t.pribadi) await jejak(q, u, `Menghapus ${t.nama} ${rp(t.nominal)} tanggal ${t.tanggal}`);
});
/** Tandai pemasukan sudah diterima atau tagihan sudah dibayar. Nominal, tanggal, dan rekening boleh disesuaikan. */
const transaksi_selesaikan: Aksi = (u, p) => tx(async (q) => {
  const t = await ambilTransaksi(q, u, uid(p.id)); if (t.status === "selesai") return { sudahAda: true };
  const tanggal = tgl(p.tanggal), nominal = uang(p.nominal), rekening = uid(p.rekening, "Rekening"); if (tanggal > hariIni()) throw new Pesan("Tanggalnya belum tiba.");
  const r = (await kunciRekening(q, u, [rekening, t.rekening], [t.rekening]))(rekening, tanggal);
  if (t.utang) { const s = await sisaUtang(q, u, t.utang); if (nominal > s.sisa) throw new Pesan(`Sisa utang ${s.nama} tinggal ${rp(s.sisa)}.`); }
  await jagaSaldo(q, u, [rekening], ya(p.izinkanMinus), () => q("update transaksi set status='selesai', tanggal=$2, nominal=$3, rekening=$4, pribadi = pribadi or $5, diubah=now() where id=$1", [t.id, tanggal, nominal, rekening, !!r.pemilik]));
  if (!t.pribadi) await jejak(q, u, `${t.jenis === "masuk" ? "Menandai diterima" : "Menandai dibayar"}: ${t.nama} ${rp(nominal)}`);
});

const rekening_simpan: Aksi = (u, p) => tx(async (q) => {
  const id = uid(p.id), nama = teks(p.nama, "Nama rekening", 40), jenis = pilih(p.jenis, ["tunai", "bank", "ewallet", "tabungan", "investasi"] as const, "Jenis rekening"), awal = uang(p.saldo_awal, "Saldo awal", -1e12), tanggal = tgl(p.tanggal_awal, "Tanggal saldo awal"), pemilik = ya(p.pribadi) ? u.id : null;
  if (tanggal > hariIni()) throw new Pesan("Tanggal saldo awal belum tiba.");
  const l = await satu<{ pemilik: string | null; saldo_awal: number }>(q, "select pemilik, saldo_awal from rekening where id = $1 for update", [id]);
  if (l?.pemilik && l.pemilik !== u.id) throw new Pesan("Rekening tidak ditemukan."); if (!(l ? l.pemilik : pemilik) || !pemilik) wajibOwner(u);
  if (await satu(q, "select 1 from rekening where lower(nama) = lower($1) and id <> $2 and pemilik is not distinct from $3 and aktif", [nama, id, pemilik])) throw new Pesan(`Rekening ${nama} sudah ada.`);
  if (!l) await q("insert into rekening (id, nama, jenis, saldo_awal, tanggal_awal, pemilik) values ($1,$2,$3,$4,$5,$6)", [id, nama, jenis, awal, tanggal, pemilik]);
  else {
    if (l.pemilik !== pemilik && await satu(q, "select 1 from transaksi where rekening = $1 or tujuan = $1", [id])) throw new Pesan("Rekening yang sudah punya transaksi tidak bisa diubah dari bersama ke pribadi, atau sebaliknya.");
    const m = await satu<{ t: string | null }>(q, "select least((select min(tanggal) from gerak where rekening = $1), (select min(tanggal) from setoran where rekening = $1)) as t", [id]); if (m?.t && m.t < tanggal) throw new Pesan(`Sudah ada transaksi tanggal ${m.t.split("-").reverse().join("/")}, jadi tanggal saldo awal tidak boleh setelahnya.`);
    await jagaSaldo(q, u, [id], ya(p.izinkanMinus), () => q("update rekening set nama=$2, jenis=$3, saldo_awal=$4, tanggal_awal=$5, pemilik=$6 where id=$1", [id, nama, jenis, awal, tanggal, pemilik]));
  }
  if (!pemilik) await jejak(q, u, `${l ? "Mengubah" : "Menambah"} rekening ${nama}${l && l.saldo_awal !== awal ? `, saldo awal ${rp(l.saldo_awal)} menjadi ${rp(awal)}` : ""}`);
  return { id };
});
const rekening_aktif: Aksi = (u, p) => tx(async (q) => {
  const id = uid(p.id), r = (await kunciRekening(q, u, [id], [id]))(id); if (r.pemilik && r.pemilik !== u.id) throw new Pesan("Rekening tidak ditemukan."); if (!r.pemilik) wajibOwner(u);
  if (!ya(p.aktif)) { const s = await saldo(q, id); if (s.saldo !== 0) throw new Pesan(`Saldo ${r.nama} masih ${rp(s.saldo)}. Pindahkan dulu ke rekening lain sampai Rp0.`); if (await satu(q, "select 1 from target where rekening = $1 and not selesai", [id])) throw new Pesan("Masih ada target yang uangnya disimpan di rekening ini."); if (await satu(q, "select 1 from berulang where rekening = $1 and aktif", [id])) throw new Pesan("Masih ada transaksi berulang yang memakai rekening ini."); }
  await q("update rekening set aktif = $2 where id = $1", [id, ya(p.aktif)]); if (!r.pemilik) await jejak(q, u, `${ya(p.aktif) ? "Mengaktifkan" : "Menonaktifkan"} rekening ${r.nama}`);
});
/** Samakan saldo catatan dengan saldo sebenarnya; selisihnya dicatat sebagai transaksi supaya jejaknya jelas. */
const rekening_cocokkan: Aksi = (u, p) => tx(async (q) => {
  const id = uid(p.id), r = (await kunciRekening(q, u, [id]))(id); if (!r.pemilik) wajibOwner(u);
  const s = await saldo(q, id), selisih = uang(p.saldo, "Saldo sebenarnya", -1e12) - s.saldo; if (!selisih) return { selisih: 0 };
  const jenis = selisih > 0 ? "masuk" : "keluar", k = await satu<{ id: string }>(q, "select id from kategori where jenis = $1 order by nama in ('Pemasukan lainnya', 'Biaya tidak terduga') desc, aktif desc, urutan limit 1", [jenis]);
  await q("insert into transaksi (id, jenis, tanggal, nama, kategori, nominal, rekening, catatan, pribadi, pembuat) values ($1,$2,$3,'Penyesuaian saldo',$4,$5,$6,$7,$8,$9)", [randomUUID(), jenis, hariIni(), k!.id, Math.abs(selisih), id, `Saldo di catatan ${rp(s.saldo)}, saldo sebenarnya ${rp(s.saldo + selisih)}`, !!r.pemilik, u.id]);
  if (!r.pemilik) await jejak(q, u, `Mencocokkan saldo ${r.nama}, selisih ${rp(selisih)}`); return { selisih };
});

const kategori_simpan: Aksi = (u, p) => tx(async (q) => {
  wajibOwner(u); const id = uidOpsi(p.id), nama = teks(p.nama, "Nama kategori", 40), jenis = pilih(p.jenis, ["masuk", "keluar"] as const, "Jenis"), kelompok = jenis === "masuk" ? "Pemasukan" : teks(p.kelompok, "Kelompok", 40);
  if (await satu(q, "select 1 from kategori where lower(nama) = lower($1) and jenis = $2 and id is distinct from $3", [nama, jenis, id])) throw new Pesan(`Kategori ${nama} sudah ada.`);
  if (id) await q("update kategori set nama = $2, kelompok = $3, aktif = $4 where id = $1 and jenis = $5", [id, nama, kelompok, p.aktif !== false, jenis]);
  else await q("insert into kategori (jenis, kelompok, nama, urutan) values ($1, $2, $3, (select coalesce(max(urutan), 0) + 1 from kategori))", [jenis, kelompok, nama]);
  await jejak(q, u, `${id ? "Mengubah" : "Menambah"} kategori ${nama}`);
});

const bulanDari = (v: unknown) => tgl(v, "Bulan").slice(0, 8) + "01";
const anggaran_simpan: Aksi = (u, p) => tx(async (q) => {
  wajibOwner(u); const id = uid(p.id), bulan = bulanDari(p.bulan), nama = teks(p.nama, "Nama anggaran", 40), batas = uang(p.batas, "Batas"), kat = Array.isArray(p.kategori) ? [...new Set(p.kategori.map((x) => uid(x, "Kategori")))] : []; if (!kat.length) throw new Pesan("Pilih minimal satu kategori.");
  if ((await q("select 1 from kategori where id = any($1) and jenis = 'keluar'", [kat])).length !== kat.length) throw new Pesan("Kategori tidak ditemukan.");
  const bentrok = await q<{ k: string; a: string }>("select k.nama as k, a.nama as a from anggaran_kategori x join kategori k on k.id = x.kategori join anggaran a on a.id = x.anggaran where x.bulan = $1 and x.kategori = any($2) and x.anggaran <> $3", [bulan, kat, id]); if (bentrok.length) throw new Pesan(`${bentrok.map((b) => b.k).join(", ")} sudah masuk anggaran ${bentrok[0].a}. Satu kategori hanya boleh di satu anggaran.`);
  await q("insert into anggaran (id, bulan, nama, batas) values ($1,$2,$3,$4) on conflict (id) do update set nama = $3, batas = $4 where anggaran.bulan = $2", [id, bulan, nama, batas]);
  await q("delete from anggaran_kategori where anggaran = $1", [id]); await q("insert into anggaran_kategori select $1, $2, unnest($3::uuid[])", [id, bulan, kat]); await jejak(q, u, `Mengatur anggaran ${nama} ${rp(batas)} untuk ${bulan.slice(0, 7)}`);
});
const anggaran_hapus: Aksi = (u, p) => tx(async (q) => { wajibOwner(u); const a = await satu<{ nama: string }>(q, "delete from anggaran where id = $1 returning nama", [uid(p.id)]); if (a) await jejak(q, u, `Menghapus anggaran ${a.nama}`); });
const anggaran_salin: Aksi = (u, p) => tx(async (q) => {
  wajibOwner(u); const bulan = bulanDari(p.bulan); if (await satu(q, "select 1 from anggaran where bulan = $1", [bulan])) throw new Pesan("Bulan ini sudah punya anggaran.");
  const dari = (await satu<{ b: string | null }>(q, "select max(bulan) as b from anggaran where bulan < $1", [bulan]))?.b; if (!dari) throw new Pesan("Belum ada anggaran bulan sebelumnya yang bisa disalin.");
  for (const a of await q<{ id: string; nama: string; batas: number }>("select * from anggaran where bulan = $1", [dari])) { const id = randomUUID(); await q("insert into anggaran (id, bulan, nama, batas) values ($1,$2,$3,$4)", [id, bulan, a.nama, a.batas]); await q("insert into anggaran_kategori select $1, $2, kategori from anggaran_kategori where anggaran = $3", [id, bulan, a.id]); }
  await jejak(q, u, `Menyalin anggaran ${dari.slice(0, 7)} ke ${bulan.slice(0, 7)}`);
});

const terkumpul = async (q: Q, id: string) => (await satu<{ n: number }>(q, "select coalesce(sum(nominal), 0)::bigint as n from setoran where target = $1", [id]))!.n;
const target_simpan: Aksi = (u, p) => tx(async (q) => {
  wajibOwner(u); const id = uid(p.id), nama = teks(p.nama, "Nama target", 60), jenis = pilih(p.jenis, ["rumah", "kendaraan", "darurat", "liburan", "pendidikan", "lainnya"] as const, "Jenis target"), nominal = uang(p.nominal, "Nominal target"), tenggat = tglOpsi(p.tenggat, "Tenggat"), rekening = uid(p.rekening, "Rekening penyimpanan");
  const l = await satu<{ rekening: string }>(q, "select rekening from target where id = $1 for update", [id]), r = (await kunciRekening(q, u, [rekening], l ? [l.rekening] : []))(rekening); if (r.pemilik) throw new Pesan("Target keluarga harus disimpan di rekening bersama.");
  if (l && l.rekening !== rekening && await terkumpul(q, id)) throw new Pesan("Tarik dulu uang yang sudah terkumpul sebelum mengganti rekeningnya.");
  await q("insert into target (id, nama, jenis, nominal, tenggat, rekening, catatan) values ($1,$2,$3,$4,$5,$6,$7) on conflict (id) do update set nama=$2, jenis=$3, nominal=$4, tenggat=$5, rekening=$6, catatan=$7", [id, nama, jenis, nominal, tenggat, rekening, teks(p.catatan, "Catatan", 300, false)]); await jejak(q, u, `${l ? "Mengubah" : "Membuat"} target ${nama} ${rp(nominal)}`);
});
const target_setor: Aksi = (u, p) => tx(async (q) => {
  const id = uid(p.id); if (await satu(q, "select 1 from setoran where id = $1", [id])) return { sudahAda: true };
  const t = await satu<{ id: string; nama: string; rekening: string; selesai: boolean }>(q, "select * from target where id = $1 for update", [uid(p.target, "Target")]); if (!t) throw new Pesan("Target tidak ditemukan.", "HILANG", 404);
  const tarik = ya(p.tarik), nominal = uang(p.nominal), tanggal = tgl(p.tanggal), lain = uid(p.rekening, "Rekening"); if (tarik) wajibOwner(u); if (tanggal > hariIni()) throw new Pesan("Tanggalnya belum tiba.");
  const cari = await kunciRekening(q, u, [lain, t.rekening]), r = cari(lain, tanggal); cari(t.rekening, tanggal);
  if (tarik) { const n = await terkumpul(q, t.id); if (nominal > n) throw new Pesan(`Yang terkumpul baru ${rp(n)}.`); }
  if (!tarik) { const s = await saldo(q, lain), bebas = s.saldo - s.alokasi; if (nominal > bebas) throw new Pesan(u.lihat_saldo || r.pemilik ? `Uang yang belum disisihkan di ${r.nama} tinggal ${rp(Math.max(0, bebas))}.` : `Uang di ${r.nama} tidak cukup.`); }
  let tr: string | null = null;
  if (lain !== t.rekening) { tr = randomUUID(); await q("insert into transaksi (id, jenis, tanggal, nama, nominal, rekening, tujuan, pembuat) values ($1,'transfer',$2,$3,$4,$5,$6,$7)", [tr, tanggal, `${tarik ? "Tarik dari" : "Setor ke"} target ${t.nama}`, nominal, tarik ? t.rekening : lain, tarik ? lain : t.rekening, u.id]); }
  await q("insert into setoran (id, target, tanggal, nominal, rekening, transaksi, catatan, pembuat) values ($1,$2,$3,$4,$5,$6,$7,$8)", [id, t.id, tanggal, tarik ? -nominal : nominal, t.rekening, tr, teks(p.catatan, "Catatan", 200, false), u.id]);
  await jejak(q, u, `${tarik ? "Menarik" : "Menyetor"} ${rp(nominal)} ${tarik ? "dari" : "ke"} target ${t.nama}`);
});
const setoran_hapus: Aksi = (u, p) => tx(async (q) => {
  const s = await satu<{ id: string; target: string; nominal: number; transaksi: string | null; rekening: string; pembuat: string }>(q, "select * from setoran where id = $1 for update", [uid(p.id)]); if (!s) throw new Pesan("Setoran tidak ditemukan.", "HILANG", 404); if (s.pembuat !== u.id) wajibOwner(u);
  await q("select 1 from target where id = $1 for update", [s.target]); if (await terkumpul(q, s.target) - s.nominal < 0) throw new Pesan("Uangnya sudah ditarik, jadi setoran ini tidak bisa dihapus.");
  if (s.transaksi) { const t = await satu<T>(q, "select * from transaksi where id = $1", [s.transaksi]); await q("select 1 from rekening where id = any($1) order by id for update", [[t!.rekening, t!.tujuan]]); await jagaSaldo(q, u, [t!.rekening, t!.tujuan], ya(p.izinkanMinus), () => q("delete from transaksi where id = $1", [s.transaksi])); }
  else await jagaSaldo(q, u, [s.rekening], ya(p.izinkanMinus), () => q("delete from setoran where id = $1", [s.id]));
  await jejak(q, u, `Menghapus setoran target ${rp(s.nominal)}`);
});
const target_selesai: Aksi = (u, p) => tx(async (q) => { wajibOwner(u); await q("update target set selesai = $2 where id = $1", [uid(p.id), ya(p.selesai)]); });
const target_hapus: Aksi = (u, p) => tx(async (q) => { wajibOwner(u); const t = await satu<{ nama: string }>(q, "delete from target where id = $1 returning nama", [uid(p.id)]); if (t) await jejak(q, u, `Menghapus target ${t.nama}`); });

const utang_simpan: Aksi = (u, p) => tx(async (q) => {
  const id = uid(p.id), nama = teks(p.nama, "Nama utang", 60), total = uang(p.total, "Total yang harus dibayar"), awal = uang(p.dibayar_awal ?? 0, "Yang sudah dibayar", 0), cicilan = uang(p.cicilan ?? 0, "Cicilan", 0), tempo = tglOpsi(p.tempo, "Jatuh tempo"), pribadi = ya(p.pribadi);
  if (awal > total) throw new Pesan("Yang sudah dibayar tidak boleh melebihi totalnya."); if (cicilan && !tempo) throw new Pesan("Isi tanggal jatuh tempo cicilan pertama.");
  const ada = await satu<{ pembuat: string; pribadi: boolean }>(q, "select pembuat, pribadi from utang where id = $1 for update", [id]); if (ada && ada.pribadi && ada.pembuat !== u.id) throw new Pesan("Utang tidak ditemukan."); if (ada ? ada.pembuat !== u.id : !pribadi) wajibOwner(u);
  if (ada) { if (ada.pribadi !== pribadi && await satu(q, "select 1 from transaksi where utang = $1", [id])) throw new Pesan("Utang yang sudah punya transaksi tidak bisa diubah dari bersama ke pribadi, atau sebaliknya."); const s = await sisaUtang(q, u, id); if (total - awal < s.dibayar) throw new Pesan(`Sudah ada pembayaran ${rp(s.dibayar)}, jadi totalnya tidak boleh lebih kecil.`); }
  await q("insert into utang (id, nama, pemberi, total, dibayar_awal, cicilan, tempo, catatan, pribadi, pembuat) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict (id) do update set nama=$2, pemberi=$3, total=$4, dibayar_awal=$5, cicilan=$6, tempo=$7, catatan=$8, pribadi=$9", [id, nama, teks(p.pemberi, "Pemberi", 60, false), total, awal, cicilan, tempo, teks(p.catatan, "Catatan", 300, false), pribadi, u.id]);
  if (!ada && p.terimaRekening) { const n = uang(p.terimaNominal, "Uang yang diterima"), tanggal = tgl(p.terimaTanggal), rek = uid(p.terimaRekening, "Rekening"); if (tanggal > hariIni()) throw new Pesan("Tanggalnya belum tiba."); const r = (await kunciRekening(q, u, [rek]))(rek, tanggal); if (!r.pemilik !== !pribadi && r.pemilik) throw new Pesan("Rekening pribadi hanya untuk utang pribadi."); await q("insert into transaksi (id, jenis, tanggal, nama, nominal, rekening, pribadi, pembuat, utang) values ($1,'pinjaman',$2,$3,$4,$5,$6,$7,$8)", [randomUUID(), tanggal, `Pinjaman masuk: ${nama}`, n, rek, pribadi, u.id, id]); }
  if (!pribadi) await jejak(q, u, `${ada ? "Mengubah" : "Mencatat"} utang ${nama} ${rp(total)}`);
});
const utang_hapus: Aksi = (u, p) => tx(async (q) => {
  const s = await sisaUtang(q, u, uid(p.id)); if (s.pembuat !== u.id) wajibOwner(u); if (await satu(q, "select 1 from transaksi where utang = $1 and jenis = 'keluar'", [s.id])) throw new Pesan("Utang ini sudah punya pembayaran. Hapus dulu pembayarannya bila memang salah catat.");
  const r = (await q<{ rekening: string }>("select rekening from transaksi where utang = $1", [s.id])).map((x) => x.rekening); await jagaSaldo(q, u, r, ya(p.izinkanMinus), () => q("delete from transaksi where utang = $1", [s.id])); await q("delete from utang where id = $1", [s.id]); if (!s.pribadi) await jejak(q, u, `Menghapus utang ${s.nama}`);
});

const berulang_simpan: Aksi = async (u, p) => {
  const r = await tx(async (q) => {
    const id = uid(p.id), jenis = pilih(p.jenis, ["masuk", "keluar"] as const, "Jenis"), mulai = tgl(p.mulai, "Tanggal mulai"), akhir = tglOpsi(p.akhir, "Tanggal berakhir"), frek = pilih(p.frekuensi, ["mingguan", "bulanan", "tahunan"] as const, "Jadwal"), kategori = uid(p.kategori, "Kategori"), rekening = uid(p.rekening, "Rekening"); if (akhir && akhir < mulai) throw new Pesan("Tanggal berakhir harus setelah tanggal mulai.");
    const l = await satu<{ pembuat: string; pribadi: boolean; mulai: string; frekuensi: string; urutan: number; kategori: string; rekening: string }>(q, "select * from berulang where id = $1 for update", [id]); if (l && l.pembuat !== u.id && (l.pribadi || u.peran !== "owner")) throw new Pesan("Jadwal tidak ditemukan.");
    const k = await kategoriSah(q, kategori, jenis, l?.kategori), rek = (await kunciRekening(q, u, [rekening], l ? [l.rekening] : []))(rekening), nama = teks(p.nama, "Nama", 80, false) || k.nama, pribadi = !!rek.pemilik || ya(p.pribadi);
    let urutan = l?.urutan ?? 0; if (l && (l.mulai !== mulai || l.frekuensi !== frek)) { await q("update transaksi set berulang = null, urutan = null where berulang = $1 and status = 'selesai'", [id]); await q("delete from transaksi where berulang = $1 and status = 'menunggu'", [id]); urutan = 0; }
    if (!l || urutan === 0) { const batas = new Date(Date.now() - 366 * 864e5).toISOString().slice(0, 10); if (mulai < batas) throw new Pesan("Tanggal mulai paling lama setahun yang lalu."); }
    await q("insert into berulang (id, jenis, nama, kategori, nominal, rekening, sumber, metode, catatan, pribadi, pembuat, frekuensi, mulai, akhir, otomatis, urutan) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) on conflict (id) do update set jenis=$2, nama=$3, kategori=$4, nominal=$5, rekening=$6, sumber=$7, metode=$8, catatan=$9, pribadi=$10, frekuensi=$12, mulai=$13, akhir=$14, otomatis=$15, urutan=$16", [id, jenis, nama, kategori, uang(p.nominal), rekening, teks(p.sumber, "Sumber", 80, false), teks(p.metode, "Metode", 40, false), teks(p.catatan, "Catatan", 300, false), pribadi, u.id, frek, mulai, akhir, ya(p.otomatis), urutan]);
    if (!pribadi) await jejak(q, u, `${l ? "Mengubah" : "Menambah"} jadwal ${nama}`); return { id };
  });
  await jalankanBerulang(true); return r;
};
const berulang_aktif: Aksi = async (u, p) => {
  await tx(async (q) => {
    const b = await satu<{ id: string; nama: string; pembuat: string; pribadi: boolean; mulai: string; frekuensi: string; urutan: number }>(q, "select * from berulang where id = $1 for update", [uid(p.id)]); if (!b || (b.pembuat !== u.id && (b.pribadi || u.peran !== "owner"))) throw new Pesan("Jadwal tidak ditemukan.", "HILANG", 404);
    // Saat dilanjutkan, jadwal yang terlewat selama berhenti tidak dibuat.
    let n = b.urutan; if (ya(p.aktif)) while (jadwalKe(b.mulai, b.frekuensi, n) < hariIni()) n++;
    await q("update berulang set aktif = $2, urutan = $3 where id = $1", [b.id, ya(p.aktif), n]); if (!b.pribadi) await jejak(q, u, `${ya(p.aktif) ? "Melanjutkan" : "Menghentikan"} jadwal ${b.nama}`);
  });
  await jalankanBerulang(true);
};
let terakhir = "";
/** Buat transaksi dari jadwal yang sudah tiba. Aman dipanggil berkali-kali: (berulang, urutan) unik. */
export async function jalankanBerulang(paksa = false) {
  const t = hariIni(); if (!paksa && terakhir === t) return;
  await tx(async (q) => {
    for (const b of await q<{ id: string; jenis: string; nama: string; kategori: string; nominal: number; rekening: string; sumber: string; metode: string; catatan: string; pribadi: boolean; pembuat: string; frekuensi: string; mulai: string; akhir: string | null; otomatis: boolean; urutan: number; tanggal_awal: string }>("select b.*, r.tanggal_awal from berulang b join rekening r on r.id = b.rekening where b.aktif order by b.id for update of b")) {
      let n = b.urutan; for (let d = jadwalKe(b.mulai, b.frekuensi, n); d <= t && (!b.akhir || d <= b.akhir) && n < b.urutan + 400; d = jadwalKe(b.mulai, b.frekuensi, ++n))
        await q("insert into transaksi (id, jenis, tanggal, nama, kategori, nominal, rekening, sumber, metode, catatan, status, pribadi, pembuat, berulang, urutan) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) on conflict (berulang, urutan) do nothing", [randomUUID(), b.jenis, d, b.nama, b.kategori, b.nominal, b.rekening, b.sumber, b.metode, b.catatan, b.otomatis && d >= b.tanggal_awal ? "selesai" : "menunggu", b.pribadi, b.pembuat, b.id, n]);
      if (n !== b.urutan) await q("update berulang set urutan = $2 where id = $1", [b.id, n]);
    }
  });
  terakhir = t;
}

export const cekSandi = (v: unknown) => { if (typeof v !== "string" || v.length < 8 || v.length > 200) throw new Pesan("Password minimal 8 karakter."); return v; };
export const cekUsername = (v: unknown) => { const s = typeof v === "string" ? v.trim().toLowerCase() : ""; if (!/^[a-z0-9._-]{3,30}$/.test(s)) throw new Pesan("Username 3 sampai 30 karakter: huruf kecil, angka, titik, garis bawah, atau strip."); return s; };
export const cekEmail = (v: unknown) => { const s = typeof v === "string" ? v.trim().toLowerCase() : ""; if (!s) return null; if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) || s.length > 120) throw new Pesan("Alamat email tidak valid."); return s; };
const pengguna_simpan: Aksi = (u, p) => tx(async (q) => {
  wajibOwner(u); const id = uidOpsi(p.id), nama = teks(p.nama, "Nama", 40), peran = pilih(p.peran, ["owner", "anggota"] as const, "Peran"), aktif = p.aktif !== false, izin = [ya(p.lihat_saldo), ya(p.lihat_anggaran), ya(p.lihat_laporan)];
  if (!id) { await q("insert into pengguna (username, email, nama, peran, sandi, lihat_saldo, lihat_anggaran, lihat_laporan) values ($1,$2,$3,$4,$5,$6,$7,$8)", [cekUsername(p.username), cekEmail(p.email), nama, peran, await acak(cekSandi(p.sandi)), ...izin]); return void await jejak(q, u, `Menambah akun ${nama}`); }
  await q("select 1 from pengguna order by id for update"); if (!(await satu(q, "select 1 from pengguna where id = $1", [id]))) throw new Pesan("Akun tidak ditemukan.");
  if ((peran !== "owner" || !aktif) && !(await satu(q, "select 1 from pengguna where peran = 'owner' and aktif and id <> $1", [id]))) throw new Pesan("Harus ada minimal satu Owner yang aktif.");
  await q("update pengguna set username=$2, email=$3, nama=$4, peran=$5, aktif=$6, lihat_saldo=$7, lihat_anggaran=$8, lihat_laporan=$9 where id=$1", [id, cekUsername(p.username), cekEmail(p.email), nama, peran, aktif, ...izin]);
  if (p.sandi) { await q("update pengguna set sandi = $2 where id = $1", [id, await acak(cekSandi(p.sandi))]); await keluarkanSemua(q, id, id === u.id); } if (!aktif) await keluarkanSemua(q, id); await jejak(q, u, `Mengubah akun ${nama}${p.sandi ? " dan mengganti passwordnya" : ""}`);
});
const profil_simpan: Aksi = (u, p) => tx(async (q) => { await q("update pengguna set nama = $2, email = $3 where id = $1", [u.id, teks(p.nama, "Nama", 40), cekEmail(p.email)]); });
const sandiBenar = async (q: Q, u: Saya, v: unknown) => { const s = await satu<{ sandi: string }>(q, "select sandi from pengguna where id = $1", [u.id]); if (typeof v !== "string" || !(await cocok(v, s!.sandi))) throw new Pesan("Password sekarang salah."); };
const sandi_ganti: Aksi = (u, p) => tx(async (q) => { await sandiBenar(q, u, p.lama); await q("update pengguna set sandi = $2 where id = $1", [u.id, await acak(cekSandi(p.baru))]); await keluarkanSemua(q, u.id, true); });
const pulih_baru: Aksi = (u, p) => tx(async (q) => { await sandiBenar(q, u, p.lama); const k = kodePulih(); await q("update pengguna set pulih = $2 where id = $1", [u.id, await acak(k)]); return { kode: k }; });
const pengaturan_simpan: Aksi = (u, p) => tx(async (q) => { wajibOwner(u); await q("update meta set nama_keluarga = $1", [teks(p.nama_keluarga, "Nama keluarga", 40)]); });
const notif_baca: Aksi = (u, p) => tx(async (q) => { const k = (Array.isArray(p.kunci) ? p.kunci : []).filter((x): x is string => typeof x === "string" && x.length < 120).slice(0, 200); await q("insert into notif_baca (pengguna, kunci) select $1, unnest($2::text[]) on conflict do nothing", [u.id, k]); await q("delete from notif_baca where waktu < now() - interval '400 days'"); });

export const TULIS: Record<string, Aksi> = { transaksi_simpan, transaksi_hapus, transaksi_selesaikan, rekening_simpan, rekening_aktif, rekening_cocokkan, kategori_simpan, anggaran_simpan, anggaran_hapus, anggaran_salin, target_simpan, target_setor, setoran_hapus, target_selesai, target_hapus, utang_simpan, utang_hapus, berulang_simpan, berulang_aktif, pengguna_simpan, profil_simpan, sandi_ganti, pulih_baru, pengaturan_simpan, notif_baca };
