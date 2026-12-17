import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

/** Ícono de la app: tuerca señal sobre tinta (sistema "Sello"). */
export default function Icono() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0E1726", borderRadius: 112 }}>
        <svg width={300} height={300} viewBox="0 0 100 100">
          <path fillRule="evenodd" d="M50 4 L89.8 27 L89.8 73 L50 96 L10.2 73 L10.2 27 Z M50 32 A18 18 0 1 0 50 68 A18 18 0 1 0 50 32 Z" fill="#FF5A1F" />
        </svg>
      </div>
    ),
    size,
  );
}
