import Link from "next/link";
import { after } from "next/server";
import { authClient } from "@/lib/supabase-server";
import { noLeidos, procesarAvisos } from "@/lib/avisos-envio";
import { resolverDisputasSinRespuesta } from "@/lib/automaticos";
import { Icon } from "./ui";

/** Campana de avisos (plataforma). De paso, despacha por correo y WhatsApp lo que esté pendiente. */
export async function Campana({ oscura = false }: { oscura?: boolean }) {
  const { data } = await (await authClient()).auth.getUser().catch(() => ({ data: { user: null } }));
  if (!data.user) return null;
  const n = await noLeidos(data.user.id).catch(() => 0);
  after(async () => { await resolverDisputasSinRespuesta().catch(() => 0); await procesarAvisos(20).catch(() => null); });
  return (
    <Link href="/avisos" aria-label={n ? `${n} avisos sin leer` : "Avisos"} className={`relative grid h-9 w-9 place-items-center rounded-full ${oscura ? "text-tinta-muted hover:text-white" : ""}`}>
      <Icon name="bell" size={21} />
      {n > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-senal px-1 text-[11px] font-bold text-white">{n > 99 ? "99+" : n}</span>}
    </Link>
  );
}
