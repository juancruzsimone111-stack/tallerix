import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SitioFooter, SitioHeader } from "@/components/sitio";
import { VIDEOS, videoPorSlug } from "@/lib/videos";

export function generateStaticParams() {
  return VIDEOS.map((v) => ({ slug: v.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const v = videoPorSlug((await params).slug);
  if (!v) return {};
  return {
    title: `${v.titulo} · Tallerix en video`,
    description: v.sub,
    openGraph: { title: `${v.titulo} · Tallerix`, description: v.sub, images: [`/videos/${v.slug}.jpg`], videos: [{ url: `/videos/${v.slug}.mp4`, type: "video/mp4", width: 1920, height: 1080 }] },
  };
}

export default async function VideoFlujo({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const v = videoPorSlug(slug);
  if (!v) notFound();
  const i = VIDEOS.indexOf(v);
  const sig = VIDEOS[(i + 1) % VIDEOS.length];
  return (
    <div className="min-h-dvh bg-surf text-ink">
      <SitioHeader />
      <main className="mx-auto max-w-5xl px-5 py-10">
        <Link href="/videos" className="text-[15px] font-semibold text-ink-2 hover:text-ink">← Todos los videos</Link>
        <p className="cifra mt-6 text-[12px] uppercase tracking-[0.1em] text-muted">{v.para} · {i + 1} de {VIDEOS.length}</p>
        <h1 className="mt-1 text-[34px] font-semibold leading-tight tracking-[-0.03em]">{v.titulo}</h1>
        <p className="mt-1 text-[17px] text-ink-2">{v.sub}</p>
        <video className="mt-6 aspect-video w-full rounded-2xl border border-line bg-ink" src={`/videos/${v.slug}.mp4`} poster={`/videos/${v.slug}.jpg`} controls playsInline preload="metadata" />
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <a href={`/videos/${v.slug}.mp4`} download className="rounded-full border border-ink px-5 py-2.5 text-[15px] font-semibold">Descargar video</a>
          <Link href={`/videos/${sig.slug}`} className="rounded-full bg-ink px-5 py-2.5 text-[15px] font-semibold text-white">Siguiente: {sig.titulo} →</Link>
        </div>
        <nav className="mt-10 grid gap-2 sm:grid-cols-2">
          {VIDEOS.map((o, n) => (
            <Link key={o.slug} href={`/videos/${o.slug}`} aria-current={o.slug === v.slug ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-[15px] ${o.slug === v.slug ? "border-ink bg-card font-semibold" : "border-line bg-card hover:border-ink"}`}>
              <span className="cifra text-[13px] text-muted">{String(n + 1).padStart(2, "0")}</span>{o.titulo}
              <span className="cifra ml-auto text-[12px] text-muted">{o.duracion}</span>
            </Link>
          ))}
        </nav>
      </main>
      <SitioFooter />
    </div>
  );
}
