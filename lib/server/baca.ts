import "server-only";
import { Pesan, q, satu } from "./db";
import type { Saya } from "./sesi";
import { hariIni, jadwalKe, pilih, tgl, uid, wajib, wajibOwner, type P } from "./alat";
import { akhirBulan, awalBulan, tambahHari } from "../tanggal";
type Aksi = (u: Saya, p: P) => Promise<unknown>;
/* Aturan privasi, berlaku untuk semua pembacaan:
   - RINCI: rincian transaksi pribadi hanya untuk pencatatnya. Owner pun hanya melihat jumlahnya.
   - CAKUP: yang ikut dihitung. Owner: semuanya. Anggota: transaksi bersama, miliknya sendiri, dan yang memakai rekening bersama. */
const RINCI = "(not t.pribadi or t.pembuat = $1)";
const cakup = (u: Saya) => (u.peran === "owner" ? "($1::uuid is not null)" : "(not t.pribadi or t.pembuat = $1 or r.pemilik is null)");
const cakupRek = (u: Saya) => (u.peran === "owner" ? "($1::uuid is not null)" : "(r.pemilik is null or r.pemilik = $1)");
const NAMA_REK = (a: string) => `case when ${a}.pemilik is null or ${a}.pemilik = $1 then ${a}.nama else 'Rekening pribadi ' || (select nama from pengguna where id = ${a}.pemilik) end`;
const KOLOM = `t.id, t.jenis, t.tanggal, t.waktu, t.nama, t.kategori, k.nama as kategori_nama, k.kelompok, t.nominal, t.rekening, ${NAMA_REK("r")} as rekening_nama, t.tujuan, ${NAMA_REK("r2")} as tujuan_nama, t.sumber, t.metode, t.catatan, t.status, t.pribadi, t.pembuat, p.nama as pembuat_nama, t.utang, t.berulang, t.induk, exists (select 1 from bukti b where b.transaksi = t.id) as ada_bukti, exists (select 1 from setoran s where s.transaksi = t.id) as setoran, coalesce((select sum(nominal) from transaksi x where x.induk = t.id), 0)::bigint as biaya`;
const DARI = "from transaksi t join rekening r on r.id = t.rekening left join rekening r2 on r2.id = t.tujuan left join kategori k on k.id = t.kategori join pengguna p on p.id = t.pembuat";
const jangka = (p: P) => { const dari = tgl(p.dari), sampai = tgl(p.sampai); if (sampai < dari) throw new Pesan("Tanggal akhir harus setelah tanggal awal."); return [dari, sampai] as const; };
const urutHari = (a: string, b: string) => Math.round((+new Date(b + "T00:00:00Z") - +new Date(a + "T00:00:00Z")) / 864e5);

const saya: Aksi = async (u) => ({ ...u, keluarga: (await satu<{ n: string }>(q, "select nama_keluarga as n from meta"))!.n });

type RekRow = { id: string; nama: string; jenis: string; saldo_awal: number; tanggal_awal: string; pemilik: string | null; aktif: boolean; saldo: number; alokasi: number; milik: string | null };
const semuaRek = (u: Saya) => q<RekRow>(`select r.*, s.saldo, s.alokasi, p.nama as milik from rekening r join saldo s on s.id = r.id left join pengguna p on p.id = r.pemilik where ${cakupRek(u)} order by r.aktif desc, r.pemilik is not null, r.dibuat`, [u.id]);
/** Rekening pribadi orang lain digabung menjadi satu jumlah per orang. */
async function daftarRek(u: Saya) {
  const s = await semuaRek(u), punya = s.filter((r) => !r.pemilik || r.pemilik === u.id).map((r) => (u.lihat_saldo || r.pemilik ? r : { ...r, saldo: null, alokasi: null, saldo_awal: null }));
  const lain = new Map<string, { nama: string; saldo: number; jumlah: number }>(); for (const r of s) if (r.pemilik && r.pemilik !== u.id && r.aktif) { const x = lain.get(r.pemilik) ?? { nama: r.milik!, saldo: 0, jumlah: 0 }; x.saldo += r.saldo; x.jumlah++; lain.set(r.pemilik, x); }
  return { rekening: punya, lain: [...lain.values()], total: u.lihat_saldo ? s.reduce((a, r) => a + r.saldo, 0) : null };
}
const rekening: Aksi = (u) => daftarRek(u);
const pilihan: Aksi = async (u) => {
  const [r, kategori, sering, akhir, utang] = await Promise.all([daftarRek(u), q("select id, jenis, kelompok, nama, aktif from kategori order by urutan, nama"), q<{ id: string }>("select kategori as id from transaksi where pembuat = $1 and jenis = 'keluar' and kategori is not null and induk is null and utang is null and tanggal > $2 group by kategori order by count(*) desc, max(tanggal) desc limit 6", [u.id, tambahHari(hariIni(), -60)]),
    q<{ jenis: string; rekening: string; metode: string }>("select distinct on (jenis) jenis, rekening, metode from transaksi where pembuat = $1 and jenis in ('masuk','keluar') and induk is null order by jenis, dibuat desc", [u.id]), daftarUtang(u)]);
  return { rekening: r.rekening.filter((x) => x.aktif), kategori, sering: sering.map((x) => x.id), akhir: Object.fromEntries(akhir.map((x) => [x.jenis, x])), utang: utang.utang.filter((x) => x.sisa > 0).map(({ id, nama, sisa, cicilan, pribadi }) => ({ id, nama, sisa, cicilan, pribadi })) };
};

const PER = 40;
const daftar: Aksi = async (u, p) => {
  const [dari, sampai] = jangka(p), isi: unknown[] = [u.id, dari, sampai], s = ["t.tanggal between $2 and $3"]; const tambah = (sql: string, v: unknown) => { isi.push(v); s.push(sql.replaceAll("?", `$${isi.length}`)); };
  if (p.jenis) tambah("t.jenis = ?", pilih(p.jenis, ["masuk", "keluar", "transfer", "pinjaman"] as const, "Jenis"));
  if (p.rekening) { const id = uid(p.rekening), r = await satu<{ pemilik: string | null }>(q, "select pemilik from rekening where id = $1", [id]); if (!r || (r.pemilik && r.pemilik !== u.id)) throw new Pesan("Rekening tidak ditemukan.", "HILANG", 404); tambah("(t.rekening = ? or t.tujuan = ?)", id); }
  if (p.status) tambah("t.status = ?", pilih(p.status, ["selesai", "menunggu"] as const, "Status"));
  const umum = s.length, umumIsi = isi.length;
  if (p.kategori) tambah("t.kategori = ?", uid(p.kategori)); if (p.kelompok) tambah("k.kelompok = ?", String(p.kelompok)); if (p.punya === "saya") s.push("t.pembuat = $1"); if (p.punya === "pribadi") s.push("t.pribadi");
  if (typeof p.cari === "string" && p.cari.trim()) tambah("(t.nama ilike ? or t.catatan ilike ? or t.sumber ilike ? or k.nama ilike ?)", `%${p.cari.trim().slice(0, 60).replace(/[\\%_]/g, "\\$&")}%`);
  const saring = s.length > umum, hal = Math.max(0, Math.min(500, Number(p.halaman) || 0)), semua = p.semua === true;
  const [baris, jumlah, lain] = await Promise.all([
    q(`select ${KOLOM} ${DARI} where ${s.join(" and ")} and ${RINCI} order by t.tanggal desc, t.waktu desc, t.dibuat desc, t.id limit ${semua ? 5000 : PER + 1} offset ${semua ? 0 : hal * PER}`, isi),
    satu(q, `select count(*) as n, coalesce(sum(t.nominal) filter (where t.jenis = 'masuk' and t.status = 'selesai'), 0)::bigint as masuk, coalesce(sum(t.nominal) filter (where t.jenis = 'keluar' and t.status = 'selesai'), 0)::bigint as keluar, coalesce(sum(t.nominal) filter (where t.status = 'menunggu'), 0)::bigint as menunggu ${DARI} where ${s.join(" and ")} and ${RINCI}`, isi),
    // Bila ada pencarian atau saringan kategori, jumlah milik orang lain tidak ditampilkan supaya isinya tidak bisa ditebak.
    saring ? [] : q(`select p.nama, count(*) as n, coalesce(sum(t.nominal) filter (where t.jenis = 'masuk'), 0)::bigint as masuk, coalesce(sum(t.nominal) filter (where t.jenis = 'keluar'), 0)::bigint as keluar ${DARI} where ${s.slice(0, umum).join(" and ")} and t.pribadi and t.pembuat <> $1 and t.status = 'selesai' and t.jenis in ('masuk','keluar') and ${cakup(u)} group by p.nama order by p.nama`, isi.slice(0, umumIsi))]);
  return { baris: semua ? baris : baris.slice(0, PER), lagi: !semua && baris.length > PER, jumlah, lain };
};
const bukti: Aksi = async (u, p) => { const b = await satu<{ jenis: string; isi: Buffer }>(q, `select b.jenis, b.isi from bukti b join transaksi t on t.id = b.transaksi where t.id = $2 and ${RINCI}`, [u.id, uid(p.id)]); if (!b) throw new Pesan("Foto bukti tidak ditemukan.", "HILANG", 404); return `data:${b.jenis};base64,${b.isi.toString("base64")}`; };

/* ---------- Anggaran, target, utang, jadwal ---------- */
type Ang = { id: string; nama: string; batas: number; kategori: string[]; kategori_nama: string[]; terpakai: number };
/** Anggaran menghitung pengeluaran bersama yang sudah dibayar. Pengeluaran pribadi tidak ikut. */
const hitungAnggaran = (bulan: string) => q<Ang>("select a.id, a.nama, a.batas, array_agg(x.kategori::text) as kategori, array_agg(k.nama order by k.urutan) as kategori_nama, coalesce((select sum(t.nominal) from transaksi t where t.jenis = 'keluar' and t.status = 'selesai' and not t.pribadi and t.tanggal between $1 and $2 and t.kategori in (select kategori from anggaran_kategori where anggaran = a.id)), 0)::bigint as terpakai from anggaran a join anggaran_kategori x on x.anggaran = a.id join kategori k on k.id = x.kategori where a.bulan = $1 group by a.id order by a.dibuat, a.nama", [bulan, akhirBulan(bulan)]);
const anggaran: Aksi = async (u, p) => {
  wajib(u.lihat_anggaran); const bulan = awalBulan(tgl(p.bulan)); const [d, luar, lalu] = await Promise.all([hitungAnggaran(bulan), q("select k.id, k.nama, sum(t.nominal)::bigint as terpakai from transaksi t join kategori k on k.id = t.kategori where t.jenis = 'keluar' and t.status = 'selesai' and not t.pribadi and t.tanggal between $1 and $2 and not exists (select 1 from anggaran_kategori x where x.bulan = $1 and x.kategori = t.kategori) group by k.id order by 3 desc", [bulan, akhirBulan(bulan)]), satu<{ b: string | null }>(q, "select max(bulan) as b from anggaran where bulan < $1", [bulan])]);
  return { bulan, anggaran: d, luar, bisaSalin: !d.length && !!lalu?.b ? lalu.b : null };
};
type Tgt = { id: string; nama: string; jenis: string; nominal: number; tenggat: string | null; rekening: string; rekening_nama: string; catatan: string; selesai: boolean; terkumpul: number; setoran_akhir: string | null };
const daftarTarget = () => q<Tgt>("select t.*, r.nama as rekening_nama, coalesce(sum(s.nominal), 0)::bigint as terkumpul, max(s.tanggal) filter (where s.nominal > 0) as setoran_akhir from target t join rekening r on r.id = t.rekening left join setoran s on s.target = t.id group by t.id, r.nama order by t.selesai, t.tenggat nulls last, t.dibuat");
const target: Aksi = async () => ({ target: await daftarTarget(), setoran: await q("select s.id, s.target, s.tanggal, s.nominal, s.catatan, s.pembuat, p.nama as pembuat_nama from setoran s join pengguna p on p.id = s.pembuat order by s.tanggal desc, s.dibuat desc limit 500") });
type Utg = { id: string; nama: string; pemberi: string; total: number; dibayar_awal: number; cicilan: number; tempo: string | null; catatan: string; pribadi: boolean; pembuat: string; dibayar: number; sisa: number; berikut: string | null; milik: string };
async function daftarUtang(u: Saya) {
  const d = (await q<Utg & { dibayar_app: number }>("select u.*, s.dibayar_app, p.nama as milik from utang u join sisa_utang s on s.id = u.id join pengguna p on p.id = u.pembuat order by u.dibuat")).map((x) => { const dibayar = x.dibayar_awal + x.dibayar_app, sisa = x.total - dibayar; return { ...x, dibayar, sisa, berikut: sisa > 0 && x.cicilan && x.tempo ? jadwalKe(x.tempo, "bulanan", Math.floor(x.dibayar_app / x.cicilan)) : null }; });
  const boleh = d.filter((x) => !x.pribadi || x.pembuat === u.id), lain = new Map<string, { nama: string; sisa: number; cicilan: number }>();
  if (u.peran === "owner") for (const x of d) if (x.pribadi && x.pembuat !== u.id && x.sisa > 0) { const y = lain.get(x.pembuat) ?? { nama: x.milik, sisa: 0, cicilan: 0 }; y.sisa += x.sisa; y.cicilan += Math.min(x.cicilan, x.sisa); lain.set(x.pembuat, y); }
  const jml = (k: "sisa" | "cicilan") => boleh.filter((x) => x.sisa > 0).reduce((a, x) => a + (k === "cicilan" ? Math.min(x.cicilan, x.sisa) : x.sisa), 0) + [...lain.values()].reduce((a, x) => a + x[k], 0);
  return { utang: boleh, lain: [...lain.values()], sisa: jml("sisa"), cicilan: jml("cicilan") };
}
const utang: Aksi = async (u) => { const d = await daftarUtang(u); return { ...d, bayar: await q(`select t.id, t.utang, t.jenis, t.tanggal, t.nominal, t.status, p.nama as pembuat_nama ${DARI} where t.utang is not null and ${RINCI} order by t.tanggal desc, t.dibuat desc limit 500`, [u.id]) }; };
type Brl = { id: string; jenis: string; nama: string; nominal: number; frekuensi: string; mulai: string; akhir: string | null; urutan: number; aktif: boolean; berikut: string | null; kategori_nama: string; rekening_nama: string; otomatis: boolean; pribadi: boolean };
const daftarBerulang = async (u: Saya) => (await q<Brl>(`select t.*, k.nama as kategori_nama, ${NAMA_REK("r")} as rekening_nama, p.nama as pembuat_nama from berulang t join kategori k on k.id = t.kategori join rekening r on r.id = t.rekening join pengguna p on p.id = t.pembuat where ${RINCI} order by t.aktif desc, t.dibuat`, [u.id])).map((b) => { const n = jadwalKe(b.mulai, b.frekuensi, b.urutan); return { ...b, berikut: b.aktif && (!b.akhir || n <= b.akhir) ? n : null }; });
const menunggu = (u: Saya) => q<{ id: string; jenis: string; tanggal: string; nama: string; nominal: number; rekening: string }>(`select ${KOLOM} ${DARI} where t.status = 'menunggu' and ${RINCI} order by t.tanggal, t.nama limit 200`, [u.id]);
const jadwal: Aksi = async (u) => ({ berulang: await daftarBerulang(u), menunggu: await menunggu(u) });
/** Semua yang perlu dibayar: tagihan menunggu, jadwal 30 hari ke depan, dan cicilan. */
async function tagihan(u: Saya, hari = 30) {
  const t = hariIni(), batas = tambahHari(t, hari), [m, b, ut] = await Promise.all([menunggu(u), daftarBerulang(u), daftarUtang(u)]);
  return [...m.filter((x) => x.jenis === "keluar" && x.tanggal <= batas).map((x) => ({ jenis: "tagihan", id: x.id, nama: x.nama, nominal: x.nominal, tanggal: x.tanggal, rekening: x.rekening })),
    ...b.filter((x) => x.jenis === "keluar" && x.berikut && x.berikut <= batas).map((x) => ({ jenis: "jadwal", id: x.id, nama: x.nama, nominal: x.nominal, tanggal: x.berikut! })),
    ...ut.utang.filter((x) => x.berikut && x.berikut <= batas).map((x) => ({ jenis: "cicilan", id: x.id, nama: x.nama, nominal: Math.min(x.cicilan, x.sisa), tanggal: x.berikut! }))].sort((a, z) => (a.tanggal < z.tanggal ? -1 : 1)).map((x) => ({ ...x, hari: urutHari(t, x.tanggal) }));
}

/* ---------- Ringkasan dan laporan ---------- */
type Hari = { tanggal: string; masuk: number; keluar: number; pinjaman: number };
const perHari = (u: Saya, a: string, b: string) => q<Hari>(`select t.tanggal, coalesce(sum(t.nominal) filter (where t.jenis = 'masuk'), 0)::bigint as masuk, coalesce(sum(t.nominal) filter (where t.jenis = 'keluar'), 0)::bigint as keluar, coalesce(sum(t.nominal) filter (where t.jenis = 'pinjaman'), 0)::bigint as pinjaman from transaksi t join rekening r on r.id = t.rekening where t.status = 'selesai' and t.tanggal between $2 and $3 and ${cakup(u)} group by t.tanggal order by t.tanggal`, [u.id, a, b]);
/** Perubahan saldo dan tabungan per hari. Tabungan = isi rekening tabungan dan investasi + uang target yang disimpan di rekening lain. */
const gerakHari = (u: Saya, b: string) => q<{ tanggal: string; saldo: number; tabungan: number; awal: number; awal_tabungan: number }>(`with r as (select * from rekening r where ${cakupRek(u)}), e as (
  select r.tanggal_awal as tanggal, r.saldo_awal as saldo, case when r.jenis in ('tabungan','investasi') then r.saldo_awal else 0 end as tabungan, r.saldo_awal as awal, case when r.jenis in ('tabungan','investasi') then r.saldo_awal else 0 end as awal_tabungan from r
  union all select g.tanggal, g.nilai, case when r.jenis in ('tabungan','investasi') then g.nilai else 0 end, 0, 0 from gerak g join r on r.id = g.rekening
  union all select s.tanggal, 0, s.nominal, 0, 0 from setoran s join r on r.id = s.rekening where r.jenis not in ('tabungan','investasi'))
  select tanggal, sum(saldo)::bigint as saldo, sum(tabungan)::bigint as tabungan, sum(awal)::bigint as awal, sum(awal_tabungan)::bigint as awal_tabungan from e where tanggal <= $2 group by tanggal order by tanggal`, [u.id, b]);
async function perKategori(u: Saya, jenis: "masuk" | "keluar", a: string, b: string) {
  const d = await q<{ kelompok: string; nama: string; nilai: number }>(`select case when ${RINCI} then k.kelompok else 'Pribadi' end as kelompok, case when ${RINCI} then k.nama else 'Pribadi ' || p.nama end as nama, sum(t.nominal)::bigint as nilai ${DARI} where t.jenis = $4 and t.status = 'selesai' and t.tanggal between $2 and $3 and ${cakup(u)} group by 1, 2 order by 3 desc`, [u.id, a, b, jenis]); return d;
}
async function ringkas(u: Saya, dari: string, sampai: string) {
  const [h, g] = await Promise.all([perHari(u, dari, sampai), gerakHari(u, sampai)]), jml = (k: "masuk" | "keluar" | "pinjaman") => h.reduce((a, x) => a + x[k], 0), sblm = g.filter((x) => x.tanggal < dari), dlm = g.filter((x) => x.tanggal >= dari), s = (d: typeof g, k: "saldo" | "tabungan" | "awal" | "awal_tabungan") => d.reduce((a, x) => a + x[k], 0);
  const masuk = jml("masuk"), keluar = jml("keluar"), pinjaman = jml("pinjaman"), saldoAwal = s(sblm, "saldo"), saldoBaru = s(dlm, "awal"), saldoAkhir = saldoAwal + s(dlm, "saldo"), tabungan = s(g, "tabungan"), ditabung = s(dlm, "tabungan") - s(dlm, "awal_tabungan");
  // Selisih yang tersisa hanya bisa berasal dari transfer dengan rekening pribadi anggota lain, yang tidak terlihat oleh anggota biasa.
  const pindah = saldoAkhir - saldoAwal - saldoBaru - masuk + keluar - pinjaman;
  return { hari: h, gerak: g, masuk, keluar, pinjaman, sisa: masuk - keluar, saldoAwal, saldoBaru, saldoAkhir, pindah, tabungan, ditabung, persenTabung: masuk ? ditabung / masuk : null, persenKeluar: masuk ? keluar / masuk : null };
}
function deret(r: Awaited<ReturnType<typeof ringkas>>, dari: string, sampai: string) {
  const harian = urutHari(dari, sampai) <= 62, kunci = (t: string) => (harian ? t : t.slice(0, 7) + "-01"), m = new Map<string, { kunci: string; masuk: number; keluar: number; saldo: number; tabungan: number }>();
  let s = 0, t = 0, i = 0; while (i < r.gerak.length && r.gerak[i].tanggal < dari) { s += r.gerak[i].saldo; t += r.gerak[i++].tabungan; }
  for (let d = dari, n = 0; d <= sampai && n < 4000; d = tambahHari(d, 1), n++) { while (i < r.gerak.length && r.gerak[i].tanggal === d) { s += r.gerak[i].saldo; t += r.gerak[i++].tabungan; } const k = kunci(d), x = m.get(k) ?? { kunci: k, masuk: 0, keluar: 0, saldo: 0, tabungan: 0 }; x.saldo = s; x.tabungan = t; m.set(k, x); }
  for (const x of r.hari) { const y = m.get(kunci(x.tanggal))!; y.masuk += x.masuk; y.keluar += x.keluar; }
  return { harian, titik: [...m.values()] };
}
async function bulanan(u: Saya, sampai: string) {
  const a = jadwalKe(awalBulan(sampai), "bulanan", -11), h = await perHari(u, a, akhirBulan(sampai));
  return Array.from({ length: 12 }, (_, i) => { const b = jadwalKe(a, "bulanan", i), d = h.filter((x) => x.tanggal.slice(0, 7) === b.slice(0, 7)); return { bulan: b, masuk: d.reduce((s, x) => s + x.masuk, 0), keluar: d.reduce((s, x) => s + x.keluar, 0) }; });
}
const dashboard: Aksi = async (u, p) => {
  const [dari, sampai0] = jangka(p), t = hariIni(), sampai = sampai0 > t && dari <= t ? t : sampai0, bln = awalBulan(sampai);
  const [r, kategori, tahun, tg, ut, tag, ang, akhir, m, nRek] = await Promise.all([ringkas(u, dari, sampai), perKategori(u, "keluar", dari, sampai), bulanan(u, sampai), daftarTarget(), daftarUtang(u), tagihan(u), u.lihat_anggaran ? hitungAnggaran(bln) : [], q(`select ${KOLOM} ${DARI} where ${RINCI} and t.induk is null and t.status = 'selesai' order by t.tanggal desc, t.waktu desc, t.dibuat desc limit 6`, [u.id]), menunggu(u), satu<{ n: number }>(q, "select count(*) as n from rekening where aktif and (pemilik is null or pemilik = $1)", [u.id])]);
  const { hari: _h, gerak: _g, ...angka } = r; void _h; void _g; const g = deret(r, dari, sampai);
  const dasar = { sampai, kategori, bulanan: tahun, target: tg.filter((x) => !x.selesai), utang: { sisa: ut.sisa, cicilan: ut.cicilan, aktif: ut.utang.filter((x) => x.sisa > 0).length + ut.lain.length }, tagihan: tag, anggaran: ang, akhir, belumDiterima: m.filter((x) => x.jenis === "masuk"), harian: g.harian, jumlahRekening: nRek!.n };
  // Tanpa izin melihat saldo, angka saldo, pemasukan, dan tabungan keluarga tidak dikirim sama sekali.
  if (!u.lihat_saldo) { const s = await satu<{ masuk: number; keluar: number }>(q, "select coalesce(sum(nominal) filter (where jenis = 'masuk'), 0)::bigint as masuk, coalesce(sum(nominal) filter (where jenis = 'keluar'), 0)::bigint as keluar from transaksi where pembuat = $1 and status = 'selesai' and tanggal between $2 and $3", [u.id, dari, sampai]); return { ...dasar, terbatas: true, saya: s, kategori: [], bulanan: [], titik: [], utang: null }; }
  return { ...dasar, terbatas: false, ...angka, titik: g.titik };
};
const laporan: Aksi = async (u, p) => {
  wajib(u.lihat_laporan && u.lihat_saldo); const [dari, s0] = jangka(p), sampai = s0 > hariIni() && dari <= hariIni() ? hariIni() : s0; if (urutHari(dari, sampai) > 3700) throw new Pesan("Jangka laporan paling lama 10 tahun.");
  const [r, masuk, keluar, orang, rek, ut, tg] = await Promise.all([ringkas(u, dari, sampai), perKategori(u, "masuk", dari, sampai), perKategori(u, "keluar", dari, sampai),
    q(`select p.nama, coalesce(sum(t.nominal) filter (where t.jenis = 'masuk'), 0)::bigint as masuk, coalesce(sum(t.nominal) filter (where t.jenis = 'keluar'), 0)::bigint as keluar, coalesce(sum(t.nominal) filter (where t.jenis = 'keluar' and t.pribadi), 0)::bigint as pribadi ${DARI} where t.status = 'selesai' and t.jenis in ('masuk','keluar') and t.tanggal between $2 and $3 and ${cakup(u)} group by p.nama order by keluar desc`, [u.id, dari, sampai]),
    q(`select ${NAMA_REK("r")} as nama, sum(case when r.tanggal_awal < $2 then r.saldo_awal else 0 end + coalesce(a.x, 0))::bigint as awal, sum(case when r.tanggal_awal between $2 and $3 then r.saldo_awal else 0 end)::bigint as baru, sum(coalesce(b.m, 0))::bigint as masuk, sum(coalesce(b.k, 0))::bigint as keluar from rekening r left join lateral (select sum(nilai) as x from gerak where rekening = r.id and tanggal < $2) a on true left join lateral (select sum(nilai) filter (where nilai > 0) as m, -sum(nilai) filter (where nilai < 0) as k from gerak where rekening = r.id and tanggal between $2 and $3) b on true where ${cakupRek(u)} and r.tanggal_awal <= $3 group by 1, (r.pemilik is null or r.pemilik = $1), case when r.pemilik is null or r.pemilik = $1 then r.id end order by min(r.dibuat)`, [u.id, dari, sampai]), daftarUtang(u), daftarTarget()]);
  const { hari: _h, gerak: _g, ...angka } = r; void _h; void _g; const bulan: string[] = []; for (let b = awalBulan(dari); b <= sampai && bulan.length < 24; b = jadwalKe(b, "bulanan", 1)) bulan.push(b);
  return { dari, sampai, ...angka, ...deret(r, dari, sampai), katMasuk: masuk, katKeluar: keluar, orang, rekening: rek, utang: ut, target: tg, anggaran: u.lihat_anggaran ? (await Promise.all(bulan.map(async (b) => ({ bulan: b, isi: await hitungAnggaran(b) })))).filter((x) => x.isi.length) : [] };
};

/* ---------- Pemberitahuan ---------- */
const notifikasi: Aksi = async (u) => {
  const t = hariIni(), rp = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`, hasil: { kunci: string; jenis: "awas" | "buruk" | "baik" | "info"; judul: string; isi: string; ke: string }[] = [];
  const [ang, tag, tg, rek, m, baca] = await Promise.all([u.lihat_anggaran ? hitungAnggaran(awalBulan(t)) : [], tagihan(u, 7), daftarTarget(), semuaRek(u), menunggu(u), q<{ kunci: string }>("select kunci from notif_baca where pengguna = $1", [u.id])]);
  for (const x of tag) hasil.push({ kunci: `tempo:${x.jenis}:${x.id}:${x.tanggal}:${x.hari < 0 ? "lewat" : x.hari === 0 ? "ini" : x.hari <= 3 ? "3" : "7"}`, jenis: x.hari < 0 ? "buruk" : x.hari <= 3 ? "awas" : "info", judul: `${x.nama} ${x.hari < 0 ? `lewat ${-x.hari} hari` : x.hari === 0 ? "jatuh tempo hari ini" : `jatuh tempo ${x.hari} hari lagi`}`, isi: rp(x.nominal), ke: x.jenis === "cicilan" ? "/utang" : "/tagihan" });
  for (const a of ang) { const s = a.terpakai / a.batas, b = s > 1 ? 101 : s >= 1 ? 100 : s >= 0.8 ? 80 : s >= 0.5 ? 50 : 0; if (b) hasil.push({ kunci: `anggaran:${a.id}:${b}`, jenis: b > 100 ? "buruk" : b >= 80 ? "awas" : "info", judul: b > 100 ? `Anggaran ${a.nama} lewat ${rp(a.terpakai - a.batas)}` : b === 100 ? `Anggaran ${a.nama} pas habis` : `Anggaran ${a.nama} sudah terpakai ${Math.floor(s * 100)}%`, isi: b > 100 ? "Bisa ditutup dari anggaran lain yang masih longgar." : `Sisa ${rp(a.batas - a.terpakai)} untuk bulan ini.`, ke: "/anggaran" }); }
  for (const x of m) if (x.jenis === "masuk" && x.tanggal <= t) hasil.push({ kunci: `terima:${x.id}`, jenis: "info", judul: `${x.nama} sudah diterima?`, isi: `${rp(x.nominal)}. Tandai kalau uangnya sudah masuk.`, ke: "/pemasukan" });
  for (const x of tg) if (!x.selesai && x.terkumpul >= x.nominal) hasil.push({ kunci: `target:${x.id}`, jenis: "baik", judul: `Target ${x.nama} tercapai`, isi: `${rp(x.terkumpul)} sudah terkumpul.`, ke: "/target" });
  for (const r of rek) if (r.aktif && (!r.pemilik || r.pemilik === u.id) && (u.lihat_saldo || r.pemilik)) { if (r.saldo < 0) hasil.push({ kunci: `minus:${r.id}:${t}`, jenis: "awas", judul: `Saldo ${r.nama} minus`, isi: "Cek apakah ada pemasukan yang belum dicatat, lalu cocokkan saldonya.", ke: "/rekening" }); else if (r.saldo < r.alokasi) hasil.push({ kunci: `alokasi:${r.id}:${r.alokasi - r.saldo}`, jenis: "awas", judul: `Uang target di ${r.nama} ikut terpakai`, isi: `Kurang ${rp(r.alokasi - r.saldo)} dari yang disisihkan.`, ke: "/target" }); }
  const s = new Set(baca.map((x) => x.kunci)); return hasil.map((h) => ({ ...h, baru: !s.has(h.kunci) }));
};
const pengguna: Aksi = async (u) => { wajibOwner(u); return q("select id, username, email, nama, peran, aktif, lihat_saldo, lihat_anggaran, lihat_laporan from pengguna order by dibuat"); };
const riwayat: Aksi = async (u, p) => { wajibOwner(u); return q("select j.id, j.waktu, j.teks, p.nama from jejak j left join pengguna p on p.id = j.pengguna where ($1::bigint is null or j.id < $1) order by j.id desc limit 50", [Number(p.sebelum) || null]); };
const detail: Aksi = async (u, p) => { const t = await satu(q, `select ${KOLOM} ${DARI} where t.id = $2 and ${RINCI}`, [u.id, uid(p.id)]); if (!t) throw new Pesan("Transaksi tidak ditemukan. Mungkin sudah dihapus.", "HILANG", 404); return t; };
export const BACA: Record<string, Aksi> = { saya, pilihan, rekening, daftar, detail, bukti, anggaran, target, utang, jadwal, dashboard, laporan, notifikasi, pengguna, riwayat };
