import { BACA } from "@/lib/server/baca";
import { cadangkan, pulihkan } from "@/lib/server/cadangan";
import { Pesan } from "@/lib/server/db";
import { rute, saya } from "@/lib/server/sesi";
import { jalankanBerulang, TULIS } from "@/lib/server/tulis";
export const maxDuration = 60;
const punya = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
export const POST = rute(async ({ aksi, ...p }) => {
  const u = await saya(), a = String(aksi);
  if (a === "cadangkan") return cadangkan(u); if (a === "pulihkan") return pulihkan(u, p);
  if (punya(TULIS, a)) return TULIS[a](u, p);
  if (!punya(BACA, a)) throw new Pesan("Perintah tidak dikenal.", "TOLAK", 404);
  await jalankanBerulang(); return BACA[a](u, p);
});
