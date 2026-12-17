import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

/** Ícono de la app: "t" blanca sobre índigo Tallerix. */
export default function Icono() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#4F46E5", borderRadius: 112, color: "#fff", fontSize: 330, fontWeight: 700, fontFamily: "Georgia, serif" }}>
        t
      </div>
    ),
    size,
  );
}
