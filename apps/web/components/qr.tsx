import QRCode from "qrcode";

/** QR del código de llegada (se genera en el servidor, sin depender de servicios externos). */
export async function CodigoQR({ codigo, size = 200 }: { codigo: string; size?: number }) {
  const svg = await QRCode.toString(`TLX:${codigo}`, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#0E1726", light: "#FFFFFF" } });
  return <div role="img" aria-label={`Código QR de llegada ${codigo}`} style={{ width: size, height: size }} className="mx-auto [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />;
}
