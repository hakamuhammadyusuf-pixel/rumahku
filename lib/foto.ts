/** Perkecil foto struk di HP sebelum dikirim, supaya hemat kuota dan tempat di database. */
export async function kecilkan(f: File): Promise<string> {
  const g = await createImageBitmap(f, { imageOrientation: "from-image" }).catch(() => { throw new Error("Foto ini tidak bisa dibuka. Pakai foto JPG atau PNG."); });
  for (const [sisi, mutu] of [[1280, 0.72], [1100, 0.6], [900, 0.5], [700, 0.45]]) { const s = Math.min(1, sisi / Math.max(g.width, g.height)), c = document.createElement("canvas"); c.width = Math.round(g.width * s); c.height = Math.round(g.height * s); const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(g, 0, 0, c.width, c.height); const d = c.toDataURL("image/jpeg", mutu); if (d.length < 420_000) return d; }
  throw new Error("Foto terlalu besar. Coba foto lain.");
}
