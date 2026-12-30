import { Kerangka } from "@/components/Kerangka";
import { Sesi } from "@/components/Sesi";
export default function Utama({ children }: { children: React.ReactNode }) { return <Sesi><Kerangka>{children}</Kerangka></Sesi>; }
