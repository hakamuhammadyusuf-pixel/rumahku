"use client";
import { createContext, useContext } from "react";
import { useData } from "@/lib/api";
import type { Saya } from "@/lib/tipe";
import { Galat, Tiga } from "./ui";
const Isi = createContext<Saya | null>(null);
export const useSaya = () => useContext(Isi)!;
export function Sesi({ children }: { children: React.ReactNode }) {
  const { data, galat, ulang } = useData<Saya>("saya");
  if (galat && !data) return <main className="mx-auto max-w-md p-6 pt-24"><Galat galat={galat} ulang={ulang} /></main>;
  if (!data) return <main className="grid min-h-dvh place-items-center" role="status" aria-label="Memuat"><Tiga nama="rumah" ukuran={140} className="apung" /></main>;
  return <Isi.Provider value={data}>{children}</Isi.Provider>;
}
