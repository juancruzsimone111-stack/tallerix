import Link from "next/link";
import { SitioHeader } from "@/components/sitio";
import { db } from "@/lib/db";
import { usuarioActual } from "@/lib/sesion";

const NOMBRE: Record<string, string> = { cliente: "Particulares", empresa: "Gestores de flota", conductor: "Conductores", taller: "Talleres", tallerix: "Equipo Tallerix", todos: "General" };

/** Instructivos y preguntas frecuentes según el tipo de usuario. */
export default async function Ayuda({ searchParams }: { searchParams: Promise<{ para?: string; b?: string }> }) {
  const u = await usuarioActual();
  const q = await searchParams;
  const mias = new Set<string>(["todos"]);
  if (u?.autosPropios) mias.add("cliente");
  if (u?.empresas.some((e) => e.rol === "admin")) mias.add("empresa");
  if (u?.empresas.some((e) => e.rol !== "admin")) mias.add("conductor");
  if (u?.talleres.length) mias.add("taller");
  if (u?.esAdmin) ["cliente", "empresa", "conductor", "taller", "tallerix"].forEach((x) => mias.add(x));
  if (!u) ["cliente", "empresa", "taller"].forEach((x) => mias.add(x));
  const audiencias = [...mias].filter((a) => a !== "todos");
  const para = q.para && mias.has(q.para) ? q.para : audiencias[0] ?? "todos";
  const { data } = await db().from("help_articles").select("id, kind, title, body, audience").eq("active", true).in("audience", [para, "todos"]).order("kind", { ascending: false }).order("position");
  const quita = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const lista = (data ?? []).filter((a) => !q.b || quita(`${a.title} ${a.body}`).includes(quita(q.b)));
  const guias = lista.filter((a) => a.kind === "guia"), faqs = lista.filter((a) => a.kind === "faq");
  const cuerpo = (t: string) => t.split("\n").map((l, i) => /^\d+\./.test(l.trim()) ? <li key={i} className="ml-5 list-decimal">{l.trim().replace(/^\d+\.\s*/, "")}</li> : l.trim() ? <p key={i} className="mt-1">{l}</p> : null);
  return (
    <div className="min-h-dvh bg-surf text-ink">
      <SitioHeader />
      <main className="mx-auto max-w-3xl px-5 py-12">
        <h1 className="text-[34px] font-semibold tracking-[-0.02em]">Ayuda e instructivos</h1>
        <p className="mt-1 text-ink-2">Paso a paso y respuestas para cada tipo de usuario. ¿No encuentras algo? <Link href="/contacto" className="font-semibold text-link underline">Escríbenos</Link>.</p>
        <nav className="mt-6 flex flex-wrap gap-2">{audiencias.map((a) => <Link key={a} href={`/ayuda?para=${a}`} className={`rounded-full border px-4 py-2 text-[14px] font-semibold ${a === para ? "border-ink bg-ind text-white" : "border-line bg-card"}`}>{NOMBRE[a]}</Link>)}</nav>
        <form className="mt-4 flex gap-2"><input type="hidden" name="para" value={para} /><input name="b" defaultValue={q.b ?? ""} placeholder="Buscar: reprogramar, factura, QR…" className="h-12 w-full rounded-lg border border-line bg-card px-3.5 text-[16px]" /><button className="h-12 rounded-full bg-ind px-5 font-semibold text-white">Buscar</button></form>
        {guias.length > 0 && <section className="mt-8"><h2 className="text-[22px] font-semibold">Instructivos</h2>
          <div className="mt-3 space-y-2">{guias.map((a) => <details key={a.id} className="rounded-xl border border-line bg-card"><summary className="cursor-pointer list-none px-4 py-3 text-[16px] font-semibold">▸ {a.title}</summary><div className="border-t border-line px-4 py-3 text-[15px] text-ink-2"><ol>{cuerpo(a.body)}</ol></div></details>)}</div></section>}
        {faqs.length > 0 && <section className="mt-8"><h2 className="text-[22px] font-semibold">Preguntas frecuentes</h2>
          <div className="mt-3 divide-y divide-line border-y border-line">{faqs.map((a) => <details key={a.id} className="group"><summary className="flex cursor-pointer list-none justify-between gap-4 py-4 text-[16px] font-semibold">{a.title}<span className="text-muted transition-transform group-open:rotate-45">+</span></summary><div className="pb-4 text-[15px] text-ink-2">{cuerpo(a.body)}</div></details>)}</div></section>}
        {!lista.length && <p className="mt-8 text-muted">No encontramos resultados.</p>}
      </main>
    </div>
  );
}
