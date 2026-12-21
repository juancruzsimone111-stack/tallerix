"use client";

import { useEffect, useRef, useState } from "react";

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/** Escanea el QR de llegada con la cámara (BarcodeDetector). Si el navegador no lo soporta, se usa el código escrito. */
export function LectorQR({ inputName = "codigo" }: { inputName?: string }) {
  const [abierto, setAbierto] = useState(false);
  const [soporta, setSoporta] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const contenedor = useRef<HTMLDivElement>(null);

  // Cámara disponible: con BarcodeDetector (Chrome/Android) o, si no existe (Safari/iPhone), con jsQR leyendo cuadros del video
  useEffect(() => { setSoporta(typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia); }, []);

  useEffect(() => {
    if (!abierto) return;
    let stream: MediaStream | null = null;
    let activo = true;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (!video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const Ctor = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
        const det = Ctor ? new Ctor({ formats: ["qr_code"] }) : null;
        const jsQR = det ? null : (await import("jsqr")).default;
        const lienzo = document.createElement("canvas");
        const ctx = lienzo.getContext("2d", { willReadFrequently: true });
        while (activo && video.current) {
          let v: string | undefined;
          if (det) v = (await det.detect(video.current).catch(() => []))[0]?.rawValue;
          else if (jsQR && ctx && video.current.videoWidth) {
            lienzo.width = video.current.videoWidth; lienzo.height = video.current.videoHeight;
            ctx.drawImage(video.current, 0, 0);
            v = jsQR(ctx.getImageData(0, 0, lienzo.width, lienzo.height).data, lienzo.width, lienzo.height)?.data;
          }
          if (v) {
            const codigo = v.replace(/^TLX:/, "").trim().toUpperCase();
            const form = contenedor.current?.closest("form");
            const campo = form?.querySelector<HTMLInputElement>(`input[name="${inputName}"]`);
            if (form && campo) { campo.value = codigo; form.requestSubmit(); }
            activo = false;
            setAbierto(false);
            break;
          }
          await new Promise((res) => setTimeout(res, 250));
        }
      } catch {
        setError("No pudimos abrir la cámara. Escribe el código.");
        setAbierto(false);
      }
    })();
    return () => { activo = false; stream?.getTracks().forEach((t) => t.stop()); };
  }, [abierto, inputName]);

  if (!soporta) return null;
  return (
    <div ref={contenedor} className="mt-3">
      {abierto ? (
        <div className="overflow-hidden rounded-xl border border-line bg-tinta">
          <video ref={video} playsInline muted className="aspect-square w-full object-cover" />
          <button type="button" onClick={() => setAbierto(false)} className="w-full py-3 text-[14px] font-semibold text-white">Cerrar cámara</button>
        </div>
      ) : (
        <button type="button" onClick={() => setAbierto(true)} className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-ink text-[15px] font-semibold text-ink">
          Escanear QR con la cámara
        </button>
      )}
      {error && <p className="mt-2 text-[13px] text-err-ink">{error}</p>}
    </div>
  );
}
