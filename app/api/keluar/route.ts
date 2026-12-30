import { rute, tutupSesi } from "@/lib/server/sesi";
export const POST = rute(async () => { await tutupSesi(); });
