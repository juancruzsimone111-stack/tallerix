import { Boton, Titulo, input } from "@/components/app";
import { SubirFotos } from "@/components/subir-fotos";
import { db } from "@/lib/db";
import { guardarRecepcion } from "@/app/taller/actions";

/** P8 · Recepción obligatoria: 2 fotos del auto al llegar, kilometraje y gasolina. Sin esto no se puede terminar. */
export async function Recepcion({ cita }: { cita: string }) {
  const [{ data: b }, { count }] = await Promise.all([
    db().from("bookings").select("reception_km, reception_fuel").eq("id", cita).maybeSingle(),
    db().from("evidence").select("id", { count: "exact", head: true }).eq("booking_id", cita).eq("kind", "antes"),
  ]);
  const fotos = count ?? 0;
  const lista = !!b?.reception_km && !!b?.reception_fuel && fotos >= 2;
  if (lista) return <p className="mt-4 rounded-xl bg-surf px-4 py-2.5 text-[13.5px] text-ink-2">Recepción: {Number(b!.reception_km).toLocaleString("es-MX")} km · gasolina {b!.reception_fuel} · {fotos} fotos.</p>;
  return (
    <section className="mt-4 rounded-2xl border-2 border-senal bg-card p-4">
      <Titulo>Recepción del auto</Titulo>
      <p className="mb-3 text-[13.5px] text-ink-2">Antes de trabajar: 2 fotos del auto como llegó (frente y tablero), kilometraje y gasolina. Te protege a ti y al cliente.</p>
      {(!b?.reception_km || !b?.reception_fuel) && (
        <form action={guardarRecepcion} className="mb-3 grid grid-cols-2 gap-2">
          <input type="hidden" name="cita" value={cita} />
          <input name="km" inputMode="numeric" required placeholder="Kilometraje" className={input} />
          <select name="gasolina" required defaultValue="" className={input}>
            <option value="" disabled>Gasolina</option>
            {["reserva", "1/4", "1/2", "3/4", "lleno"].map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
          <div className="col-span-2"><Boton type="submit" variante="secundario">Guardar kilometraje y gasolina</Boton></div>
        </form>
      )}
      {fotos < 2 && <><p className="mb-2 text-[13px] text-muted">Fotos de recepción: {fotos} de 2</p><SubirFotos citaId={cita} tipo="antes" /></>}
    </section>
  );
}
