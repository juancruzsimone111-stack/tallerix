import type { Medio } from "@/lib/media";

/** Cuadrícula de fotos y videos (abren en pestaña nueva). */
export function Galeria({ medios, vacio }: { medios: Pick<Medio, "id" | "kind" | "url">[]; vacio?: string }) {
  if (!medios.length) return vacio ? <p className="text-[14px] text-muted">{vacio}</p> : null;
  return (
    <div className="grid grid-cols-3 gap-2">
      {medios.map((m) => !m.url ? null : m.kind === "video" ? (
        <video key={m.id} src={m.url} controls preload="metadata" className="aspect-square w-full rounded-xl border border-line bg-tinta object-cover" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <a key={m.id} href={m.url} target="_blank" rel="noreferrer"><img src={m.url} alt="" className="aspect-square w-full rounded-xl border border-line object-cover" /></a>
      ))}
    </div>
  );
}
