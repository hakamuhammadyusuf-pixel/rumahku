/** Kategori bawaan: [jenis, kelompok, nama]. Dipakai sekali saat pemasangan, lalu bisa diubah di Pengaturan. */
const k = (kelompok: string, ...nama: string[]) => nama.map((n) => ["keluar", kelompok, n] as const);
export const KATEGORI_AWAL: readonly (readonly [string, string, string])[] = [
  ...["Gaji", "Penghasilan usaha", "Penghasilan sampingan", "Bonus", "THR", "Komisi", "Pendapatan investasi", "Hadiah diterima", "Pengembalian uang", "Pemasukan lainnya"].map((n) => ["masuk", "Pemasukan", n] as const),
  ...k("Kebutuhan rumah tangga", "Belanja dapur", "Beras", "Sayuran", "Daging dan ayam", "Bumbu", "Air minum", "Kebutuhan kebersihan", "Perlengkapan rumah"),
  ...k("Kebutuhan pribadi", "Makan", "Minuman", "Pakaian", "Skincare", "Potong rambut", "Hiburan", "Belanja pribadi"),
  ...k("Transportasi", "Bensin", "Parkir", "Tol", "Transportasi online", "Servis kendaraan"),
  ...k("Tagihan", "Listrik", "Air", "Internet", "Pulsa", "BPJS", "Langganan aplikasi"),
  ...k("Kewajiban", "Cicilan", "Angsuran", "Utang", "Pembayaran lainnya"),
  ...k("Sosial dan keluarga", "Orang tua", "Sedekah", "Hadiah", "Acara keluarga", "Keperluan sosial"),
  ...k("Lainnya", "Kesehatan", "Pendidikan", "Biaya admin", "Biaya tidak terduga"),
];
export const KELOMPOK = ["Kebutuhan rumah tangga", "Kebutuhan pribadi", "Transportasi", "Tagihan", "Kewajiban", "Sosial dan keluarga", "Lainnya"];
