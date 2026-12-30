/** Susunan tabel. Dijalankan otomatis oleh aplikasi saat pemasangan, jadi tidak perlu menempel SQL apa pun di Neon. */
export const SKEMA = `
create table meta (id int primary key default 1 check (id = 1), versi int not null, nama_keluarga text not null default 'Keluarga kami', dipasang timestamptz not null default now());
create table pengguna (
  id uuid primary key default gen_random_uuid(), username text not null unique check (username ~ '^[a-z0-9._-]{3,30}$'), email text unique, nama text not null,
  peran text not null check (peran in ('owner','anggota')), sandi text not null, pulih text, aktif boolean not null default true,
  lihat_saldo boolean not null default true, lihat_anggaran boolean not null default true, lihat_laporan boolean not null default false, dibuat timestamptz not null default now());
create table sesi (token text primary key, pengguna uuid not null references pengguna on delete cascade, sampai timestamptz not null, dibuat timestamptz not null default now());
create index on sesi (pengguna);
create table percobaan (kunci text primary key, jumlah int not null, sampai timestamptz not null);
create table rekening (
  id uuid primary key default gen_random_uuid(), nama text not null, jenis text not null check (jenis in ('tunai','bank','ewallet','tabungan','investasi')),
  saldo_awal bigint not null default 0, tanggal_awal date not null, pemilik uuid references pengguna, aktif boolean not null default true, dibuat timestamptz not null default now());
create table kategori (
  id uuid primary key default gen_random_uuid(), jenis text not null check (jenis in ('masuk','keluar')), kelompok text not null, nama text not null, aktif boolean not null default true, urutan int not null default 0,
  unique (jenis, nama));
create table target (
  id uuid primary key default gen_random_uuid(), nama text not null, jenis text not null check (jenis in ('rumah','kendaraan','darurat','liburan','pendidikan','lainnya')), nominal bigint not null check (nominal > 0),
  tenggat date, rekening uuid not null references rekening, catatan text not null default '', selesai boolean not null default false, dibuat timestamptz not null default now());
create table utang (
  id uuid primary key default gen_random_uuid(), nama text not null, pemberi text not null default '', total bigint not null check (total > 0), dibayar_awal bigint not null default 0 check (dibayar_awal >= 0 and dibayar_awal <= total),
  cicilan bigint not null default 0 check (cicilan >= 0), tempo date, catatan text not null default '', pribadi boolean not null default false, pembuat uuid not null references pengguna, dibuat timestamptz not null default now());
create table berulang (
  id uuid primary key default gen_random_uuid(), jenis text not null check (jenis in ('masuk','keluar')), nama text not null, kategori uuid not null references kategori, nominal bigint not null check (nominal > 0), rekening uuid not null references rekening,
  sumber text not null default '', metode text not null default '', catatan text not null default '', pribadi boolean not null default false, pembuat uuid not null references pengguna,
  frekuensi text not null check (frekuensi in ('mingguan','bulanan','tahunan')), mulai date not null, akhir date, otomatis boolean not null default false, aktif boolean not null default true, urutan int not null default 0, dibuat timestamptz not null default now());
create table transaksi (
  id uuid primary key, jenis text not null check (jenis in ('masuk','keluar','transfer','pinjaman')), tanggal date not null, waktu text not null default '' check (waktu ~ '^([0-2][0-9]:[0-5][0-9])?$'), nama text not null,
  kategori uuid references kategori, nominal bigint not null check (nominal > 0), rekening uuid not null references rekening, tujuan uuid references rekening, sumber text not null default '', metode text not null default '', catatan text not null default '',
  status text not null default 'selesai' check (status in ('selesai','menunggu')), pribadi boolean not null default false, pembuat uuid not null references pengguna, berulang uuid references berulang on delete set null, urutan int,
  utang uuid references utang, induk uuid references transaksi on delete cascade, dibuat timestamptz not null default now(), diubah timestamptz,
  check ((jenis in ('masuk','keluar')) = (kategori is not null)), check ((jenis = 'transfer') = (tujuan is not null)), check (tujuan is distinct from rekening), check (utang is null or jenis in ('keluar','pinjaman')), unique (berulang, urutan));
create index on transaksi (tanggal desc, dibuat desc); create index on transaksi (rekening, tanggal); create index on transaksi (tujuan, tanggal) where tujuan is not null; create index on transaksi (kategori, tanggal); create index on transaksi (utang) where utang is not null; create index on transaksi (induk) where induk is not null;
create table setoran (
  id uuid primary key, target uuid not null references target on delete cascade, tanggal date not null, nominal bigint not null check (nominal <> 0), rekening uuid not null references rekening, transaksi uuid references transaksi on delete cascade,
  catatan text not null default '', pembuat uuid not null references pengguna, dibuat timestamptz not null default now());
create index on setoran (target, tanggal);
create table bukti (transaksi uuid primary key references transaksi on delete cascade, jenis text not null, isi bytea not null, dibuat timestamptz not null default now());
create table anggaran (id uuid primary key default gen_random_uuid(), bulan date not null check (extract(day from bulan) = 1), nama text not null, batas bigint not null check (batas > 0), dibuat timestamptz not null default now(), unique (bulan, nama));
create table anggaran_kategori (anggaran uuid not null references anggaran on delete cascade, bulan date not null, kategori uuid not null references kategori, primary key (anggaran, kategori), unique (bulan, kategori));
create table notif_baca (pengguna uuid not null references pengguna on delete cascade, kunci text not null, waktu timestamptz not null default now(), primary key (pengguna, kunci));
create table jejak (id bigint generated always as identity primary key, waktu timestamptz not null default now(), pengguna uuid references pengguna, teks text not null);
create index on jejak (waktu desc);
-- Pergerakan uang per rekening. Hanya transaksi yang sudah selesai yang mengubah saldo; transfer keluar dan masuk selalu sama besar.
create view gerak as
  select id, rekening, tanggal, case when jenis in ('masuk','pinjaman') then nominal else -nominal end as nilai, jenis, pribadi, pembuat from transaksi where status = 'selesai'
  union all select id, tujuan, tanggal, nominal, jenis, pribadi, pembuat from transaksi where status = 'selesai' and jenis = 'transfer';
create view saldo as select r.id, r.saldo_awal + coalesce((select sum(g.nilai) from gerak g where g.rekening = r.id), 0)::bigint as saldo, coalesce((select sum(s.nominal) from setoran s where s.rekening = r.id), 0)::bigint as alokasi from rekening r;
create view sisa_utang as select u.id, coalesce((select sum(t.nominal) from transaksi t where t.utang = u.id and t.jenis = 'keluar' and t.status = 'selesai'), 0)::bigint as dibayar_app from utang u;
`;
export const VERSI = 1;
