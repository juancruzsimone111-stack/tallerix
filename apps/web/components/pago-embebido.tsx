"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { useState } from "react";

let promesa: Promise<Stripe | null> | null = null;
const cargar = (pk: string) => (promesa ??= loadStripe(pk, { locale: "es-419" }));

function Formulario({ regreso, monto }: { regreso: string; monto: string }) {
  const stripe = useStripe();
  const elements = useElements();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function pagar(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setEnviando(true);
    setError(null);
    const r = await stripe.confirmPayment({ elements, confirmParams: { return_url: regreso } });
    // Solo llega aquí si hubo un error (si no, Stripe redirige a `regreso`)
    setError(r.error?.message ?? "No se pudo completar el pago.");
    setEnviando(false);
  }
  return (
    <form onSubmit={pagar}>
      <PaymentElement options={{ layout: "tabs" }} />
      {error && <p role="alert" className="mt-3 rounded-xl border border-err-b bg-err-l px-3 py-2 text-[14px] font-semibold text-err-ink">{error}</p>}
      <button disabled={!stripe || enviando} className="mt-4 h-12 w-full rounded-full bg-ind text-[16px] font-semibold text-white disabled:opacity-60">
        {enviando ? "Procesando…" : `Pagar ${monto}`}
      </button>
      <p className="mt-2 text-center text-[12px] text-muted">Pago procesado por Stripe. Tallerix nunca ve los datos de tu tarjeta.</p>
    </form>
  );
}

/** Pago con tarjeta dentro de Tallerix (Stripe Payment Element), sin salir de la app. */
export function PagoEmbebido({ pk, secreto, regreso, monto, oscuro }: { pk: string; secreto: string; regreso: string; monto: string; oscuro?: boolean }) {
  return (
    <Elements stripe={cargar(pk)} options={{
      clientSecret: secreto, locale: "es-419",
      appearance: {
        theme: oscuro ? "night" : "stripe",
        variables: { colorPrimary: "#0E1726", colorDanger: "#B4322A", fontFamily: "Schibsted Grotesk, system-ui, sans-serif", borderRadius: "10px" },
      },
    }}>
      <Formulario regreso={regreso} monto={monto} />
    </Elements>
  );
}
