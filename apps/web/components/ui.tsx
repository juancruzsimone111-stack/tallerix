import type { ReactNode } from "react";

/* ---------- Íconos (trazo simple, 24px) ---------- */
const paths: Record<string, ReactNode> = {
  back: <path d="M15 18l-6-6 6-6" />,
  pencil: <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />,
  camera: (
    <>
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  home: <path d="M4 11l8-7 8 7v9h-5v-6h-6v6H4z" />,
  calendar: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l3 2" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </>
  ),
  history: <path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4M12 8v4l3 2" />,
  shield: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
  check: <path d="M5 12l5 5 9-10" />,
  pin: (
    <>
      <path d="M12 21s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </>
  ),
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  card: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M3 10h18M7 15h4" />
    </>
  ),
  qr: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z" />,
  wallet: (
    <>
      <rect x="3" y="6" width="18" height="14" rx="2" />
      <path d="M16 13h2M3 9h18" />
    </>
  ),
  alert: <path d="M12 4l9 16H3zM12 10v4M12 17v.5" />,
  chevron: <path d="M9 6l6 6-6 6" />,
  car: (
    <>
      <path d="M4 16v-4l2-5h12l2 5v4zM4 16v2h3v-2M17 16v2h3v-2" />
      <circle cx="8" cy="13" r="1" />
      <circle cx="16" cy="13" r="1" />
    </>
  ),
};

export function Icon({ name, size = 20, className = "" }: { name: keyof typeof paths | string; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

/* ---------- Marca ---------- */
export function Logo({ size = "sm" }: { size?: "sm" | "lg" }) {
  const box = size === "lg" ? "h-14 w-14 rounded-2xl" : "h-8 w-8 rounded-lg";
  const txt = size === "lg" ? "text-[34px]" : "text-[20px]";
  return (
    <div className={`flex items-center gap-2 ${size === "lg" ? "flex-col" : ""}`}>
      <div className={`${box} grid place-items-center bg-ind text-white`}>
        <Icon name="shield" size={size === "lg" ? 30 : 18} />
      </div>
      <span className={`font-serif font-bold text-ind-d ${txt} leading-none`}>tallerix</span>
    </div>
  );
}

/* ---------- Botones: uno primario por pantalla ---------- */
export function Button({ children, variant = "primary", className = "" }: { children: ReactNode; variant?: "primary" | "secondary"; className?: string }) {
  const base = "w-full h-12 rounded-xl text-[16px] font-bold flex items-center justify-center gap-2";
  const v = variant === "primary" ? "bg-ind text-white" : "bg-white text-ind border-2 border-ind";
  return <button className={`${base} ${v} ${className}`}>{children}</button>;
}

/* ---------- Etiquetas ---------- */
export function AiTag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-vio-l border border-vio-b px-2.5 py-0.5 text-[12px] font-bold text-vio">
      <span className="h-1.5 w-1.5 rounded-full bg-vio" />
      {children}
    </span>
  );
}

export function Tag({ children, tone = "ind" }: { children: ReactNode; tone?: "ind" | "ok" | "warn" | "err" | "gray" }) {
  const t = {
    ind: "bg-ind-l text-ind border-ind-b",
    ok: "bg-ok-l text-green-700 border-ok-b",
    warn: "bg-warn-l text-yellow-700 border-warn-b",
    err: "bg-err-l text-red-600 border-red-200",
    gray: "bg-gray-50 text-gray-600 border-gray-200",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[12px] font-bold ${t}`}>{children}</span>;
}

/* ---------- Estructura de pantalla móvil ---------- */
export function Screen({ children }: { children: ReactNode }) {
  return <div className="flex h-full flex-col bg-surf">{children}</div>;
}

export function TopBar({ title, back = true, right }: { title?: string; back?: boolean; right?: ReactNode }) {
  return (
    <div className="flex h-12 items-center gap-2 px-4">
      {back && (
        <span className="-ml-1 grid h-9 w-9 place-items-center rounded-full text-gray-700" aria-label="Atrás">
          <Icon name="back" size={22} />
        </span>
      )}
      {title && <span className="text-[15px] font-bold text-gray-900">{title}</span>}
      <div className="ml-auto">{right}</div>
    </div>
  );
}

export function Body({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`flex-1 overflow-y-auto px-5 pb-4 ${className}`}>{children}</div>;
}

export function Footer({ children }: { children: ReactNode }) {
  return <div className="border-t border-line bg-white px-5 pb-6 pt-3">{children}</div>;
}

export function H1({ children }: { children: ReactNode }) {
  return <h1 className="font-serif text-[26px] font-bold leading-tight text-ind-d">{children}</h1>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-white p-4 ${className}`}>{children}</div>;
}

export function BottomNav({ active, items }: { active: string; items: { id: string; label: string; icon: string }[] }) {
  return (
    <nav className="grid border-t border-line bg-white pb-5 pt-2" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
      {items.map((it) => (
        <div key={it.id} className={`flex flex-col items-center gap-0.5 text-[11px] font-bold ${it.id === active ? "text-ind" : "text-gray-400"}`}>
          <Icon name={it.icon} size={22} />
          {it.label}
        </div>
      ))}
    </nav>
  );
}

export const navCliente = [
  { id: "inicio", label: "Inicio", icon: "home" },
  { id: "citas", label: "Citas", icon: "calendar" },
  { id: "historial", label: "Historial", icon: "history" },
  { id: "perfil", label: "Perfil", icon: "user" },
];

export const navTaller = [
  { id: "hoy", label: "Hoy", icon: "home" },
  { id: "agenda", label: "Agenda", icon: "calendar" },
  { id: "cobros", label: "Cobros", icon: "wallet" },
  { id: "perfil", label: "Perfil", icon: "user" },
];

/* ---------- Marco de teléfono para revisión ---------- */
export function Phone({ children, label, code, top }: { children: ReactNode; label: string; code: string; top?: string }) {
  return (
    <figure className="flex flex-col items-center gap-3">
      <div className="relative h-[760px] w-[360px] overflow-hidden rounded-[44px] border-[10px] border-gray-900 bg-gray-900 shadow-xl">
        <div className="absolute left-1/2 top-2 z-10 h-6 w-28 -translate-x-1/2 rounded-full bg-gray-900" />
        <div className="h-full w-full overflow-hidden rounded-[34px] bg-surf pt-8" style={top ? { background: top } : undefined}>{children}</div>
      </div>
      <figcaption className="text-center">
        <div className="text-[12px] font-bold text-ind">{code}</div>
        <div className="text-[15px] font-bold text-gray-800">{label}</div>
      </figcaption>
    </figure>
  );
}

/* ---------- QR de muestra (patrón determinístico) ---------- */
export function FakeQr({ seed = 7, size = 168 }: { seed?: number; size?: number }) {
  const n = 25;
  const cells: ReactNode[] = [];
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const finder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let on: boolean;
      if (finder(x, y)) {
        const fx = x >= n - 7 ? x - (n - 7) : x;
        const fy = y >= n - 7 ? y - (n - 7) : y;
        on = fx === 0 || fx === 6 || fy === 0 || fy === 6 || (fx >= 2 && fx <= 4 && fy >= 2 && fy <= 4);
      } else on = rnd() > 0.52;
      if (on) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />);
    }
  return (
    <svg width={size} height={size} viewBox={`0 0 ${n} ${n}`} className="fill-ind-d" shapeRendering="crispEdges" aria-label="Código QR de check-in">
      {cells}
    </svg>
  );
}
