import Link from "next/link";

export default function NoEncontrado() {
  return (
    <main className="grid min-h-dvh place-items-center bg-surf px-6 text-center text-ink">
      <div>
        <p className="tracking-[-0.02em] text-[64px] font-semibold text-ind">404</p>
        <h1 className="tracking-[-0.02em] text-[28px] font-semibold text-ind-d">No encontramos esta página</h1>
        <p className="mt-2 text-ink-2">Puede que el enlace esté mal escrito o que ya no exista.</p>
        <Link href="/" className="mt-6 inline-block rounded-xl bg-ind px-6 py-3 font-bold text-white">Ir al inicio</Link>
      </div>
    </main>
  );
}
