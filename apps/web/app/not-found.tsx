import Link from "next/link";
import { Logotipo } from "@/components/marca";

export default function NoEncontrado() {
  return (
    <main className="grid min-h-dvh place-items-center bg-surf px-6 text-center text-ink">
      <div>
        <div className="mb-8 flex justify-center text-ink"><Logotipo alto={36} /></div>
        <p className="cifra text-[56px] font-medium text-ink">404</p>
        <h1 className="tracking-[-0.02em] text-[28px] font-semibold text-ink">No encontramos esta página</h1>
        <p className="mt-2 text-ink-2">Puede que el enlace esté mal escrito o que ya no exista.</p>
        <Link href="/" className="mt-6 inline-flex h-12 items-center rounded-full bg-ind px-7 font-semibold text-white">Ir al inicio</Link>
      </div>
    </main>
  );
}
