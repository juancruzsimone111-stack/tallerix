import { AiTag, Body, BottomNav, Button, Card, FakeQr, Footer, H1, Icon, Logo, Screen, Tag, TopBar, navCliente, navTaller } from "./ui";

const auto = "Nissan Versa 2021";
const servicio = { nombre: "Cambio de balatas delanteras", precio: 850, duracion: "45 min" };
const mxn = (n: number) => `$${n.toLocaleString("es-MX")}`;

/* 05 · Inicio del cliente */
export function ClienteInicio() {
  return (
    <Screen>
      <div className="flex items-center justify-between px-5 pb-2 pt-3">
        <Logo />
        <div className="grid h-9 w-9 place-items-center rounded-full bg-ind text-[13px] font-bold text-white">MG</div>
      </div>
      <Body className="pt-2">
        <Card className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-ind-l text-ind">
            <Icon name="car" size={22} />
          </div>
          <div className="flex-1">
            <div className="text-[12px] text-gray-500">Tu auto</div>
            <div className="text-[15px] font-bold">{auto}</div>
          </div>
          <span className="text-[13px] font-bold text-ind">Cambiar</span>
        </Card>

        <h2 className="mb-3 mt-6 font-serif text-[24px] font-bold leading-tight text-ind-d">¿Qué necesita tu auto?</h2>
        <div className="grid grid-cols-2 gap-3">
          <Card className="flex flex-col gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-ind-l text-ind">
              <Icon name="pencil" />
            </div>
            <div>
              <div className="text-[15px] font-bold">Descríbelo</div>
              <div className="text-[13px] text-gray-500">Escribe qué le pasa</div>
            </div>
          </Card>
          <Card className="flex flex-col gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-ind-l text-ind">
              <Icon name="camera" />
            </div>
            <div>
              <div className="text-[15px] font-bold">Toma una foto</div>
              <div className="text-[13px] text-gray-500">La IA lo identifica</div>
            </div>
          </Card>
        </div>
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-ind-l px-4 py-3.5 text-[14px] font-bold text-ind">
          Ver catálogo completo <Icon name="chevron" size={18} />
        </div>

        <Card className="mt-6 border-warn-b bg-warn-l">
          <div className="flex items-start gap-3">
            <Icon name="clock" className="mt-0.5 text-yellow-600" />
            <div className="flex-1">
              <div className="text-[14px] font-bold">Cambio de aceite en ~600 km</div>
              <div className="text-[13px] text-gray-600">Precio cerrado desde $690</div>
            </div>
          </div>
        </Card>
      </Body>
      <BottomNav active="inicio" items={navCliente} />
    </Screen>
  );
}

/* 06 · Diagnóstico con IA */
export function ClienteDiagnostico() {
  return (
    <Screen>
      <TopBar />
      <Body>
        <H1>¿Qué le pasa a tu auto?</H1>
        <p className="mt-1 text-[14px] text-gray-500">{auto}</p>

        <div className="mt-5 rounded-2xl border-2 border-ind bg-white p-4">
          <div className="mb-2 flex justify-end">
            <AiTag>IA analizando</AiTag>
          </div>
          <p className="text-[16px] leading-snug text-gray-900">
            Rechina cuando freno, sobre todo despacio. Empezó hace como una semana.
          </p>
        </div>

        <div className="mt-4 rounded-2xl border border-vio-b bg-vio-l p-4">
          <AiTag>Resultado · 94% de confianza</AiTag>
          <div className="mt-3 text-[17px] font-bold text-gray-900">{servicio.nombre}</div>
          <p className="mt-1 text-[13px] text-gray-600">Eje delantero. Incluye balatas, mano de obra y revisión de discos.</p>
          <div className="mt-3 flex gap-2">
            <Tag>{mxn(servicio.precio)} precio cerrado</Tag>
            <Tag>{servicio.duracion}</Tag>
          </div>
        </div>
        <p className="mt-3 text-center text-[13px] text-gray-400">¿No es esto? Modificar</p>
      </Body>
      <Footer>
        <Button>Buscar talleres</Button>
      </Footer>
    </Screen>
  );
}

/* 09 · Talleres disponibles */
const talleres = [
  { nombre: "Frenos y Suspensión Narvarte", zona: "Narvarte · 1.2 km", estrellas: 4.9, servicios: 312, score: 96, mejor: true },
  { nombre: "AutoServicio Del Valle", zona: "Del Valle · 2.0 km", estrellas: 4.8, servicios: 187, score: 91 },
  { nombre: "Taller Mecánico Portales", zona: "Portales · 2.7 km", estrellas: 4.7, servicios: 96, score: 84 },
];

export function ClienteTalleres() {
  return (
    <Screen>
      <TopBar title="Talleres cercanos" />
      <Body>
        <div className="mb-4 flex items-center justify-between rounded-xl bg-white px-4 py-3 text-[14px]">
          <span className="font-bold">{servicio.nombre}</span>
          <span className="font-bold text-ind">{mxn(servicio.precio)}</span>
        </div>
        <p className="mb-3 text-[13px] text-gray-500">Mismo precio en todos. Ordenados por calidad verificada.</p>
        <div className="flex flex-col gap-3">
          {talleres.map((t) => (
            <div key={t.nombre} className={`relative rounded-2xl bg-white p-4 ${t.mejor ? "border-2 border-ind" : "border border-line"}`}>
              {t.mejor && <span className="absolute -top-2.5 left-4 rounded-full bg-ind px-2.5 py-0.5 text-[11px] font-bold text-white">Mejor opción</span>}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[15px] font-bold">{t.nombre}</div>
                  <div className="mt-0.5 flex items-center gap-1 text-[13px] text-gray-500">
                    <Icon name="pin" size={14} /> {t.zona}
                  </div>
                </div>
                <Tag tone={t.score >= 90 ? "ind" : "gray"}>Score {t.score}</Tag>
              </div>
              <div className="mt-3 flex items-center gap-3 text-[13px] text-gray-600">
                <span className="flex items-center gap-1 font-bold text-gray-900">
                  <Icon name="star" size={15} className="fill-amber-400 text-amber-400" /> {t.estrellas}
                </span>
                <span>{t.servicios} servicios</span>
                <span className="ml-auto text-[12px] text-ok font-bold">Hoy 16:00</span>
              </div>
            </div>
          ))}
        </div>
      </Body>
      <BottomNav active="inicio" items={navCliente} />
    </Screen>
  );
}

/* 11 · Pago protegido */
export function ClientePago() {
  const filas = [
    ["Servicio", servicio.nombre],
    ["Taller", "Frenos y Suspensión Narvarte"],
    ["Cuándo", "Hoy, 16:00"],
  ];
  return (
    <Screen>
      <TopBar title="Pago seguro" />
      <Body>
        <Card className="p-0">
          {filas.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-b border-line px-4 py-3 text-[14px]">
              <span className="text-gray-500">{k}</span>
              <span className="text-right font-bold">{v}</span>
            </div>
          ))}
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-[14px] font-bold">Total</span>
            <span className="text-[22px] font-bold text-ind">{mxn(servicio.precio)}</span>
          </div>
        </Card>

        <div className="mt-4 rounded-2xl bg-ind-l p-4">
          <div className="flex items-center gap-2 text-[15px] font-bold text-ind-d">
            <Icon name="shield" className="text-ind" /> Tu dinero está protegido
          </div>
          <ul className="mt-2 space-y-1.5 text-[13px] text-gray-700">
            <li className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 shrink-0 text-ind" />El taller cobra solo cuando confirmas el trabajo.</li>
            <li className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 shrink-0 text-ind" />Garantía de 15 días.</li>
            <li className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 shrink-0 text-ind" />Si algo sale mal, te devolvemos tu dinero.</li>
          </ul>
        </div>

        <div className="mt-4 text-[13px] font-bold text-gray-500">Método de pago</div>
        <div className="mt-2 flex items-center gap-3 rounded-2xl border-2 border-ind bg-white px-4 py-3">
          <Icon name="card" className="text-ind" />
          <span className="flex-1 text-[14px] font-bold">Visa terminación 4417</span>
          <span className="h-4 w-4 rounded-full border-[5px] border-ind" />
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-line bg-white px-4 py-3 text-center text-[14px] font-bold text-gray-700">OXXO</div>
          <div className="rounded-xl border border-line bg-white px-4 py-3 text-center text-[14px] font-bold text-gray-700">SPEI</div>
        </div>
      </Body>
      <Footer>
        <Button>
          <Icon name="shield" size={18} /> Pagar {mxn(servicio.precio)}
        </Button>
      </Footer>
    </Screen>
  );
}

/* 12 · Cita confirmada + QR */
export function ClienteCita() {
  return (
    <Screen>
      <Body className="flex flex-col items-center pt-8 text-center">
        <div className="grid h-14 w-14 place-items-center rounded-full bg-ind text-white">
          <Icon name="check" size={28} />
        </div>
        <H1>Cita confirmada</H1>
        <p className="mt-1 text-[14px] text-gray-600">Hoy, 16:00 · Frenos y Suspensión Narvarte</p>

        <div className="mt-6 w-full rounded-3xl border border-ind-b bg-ind-l p-5">
          <div className="text-[14px] font-bold text-ind-d">Muestra este código al llegar</div>
          <div className="mx-auto mt-4 w-fit rounded-2xl bg-white p-4">
            <FakeQr />
          </div>
          <div className="mt-3 font-mono text-[15px] font-bold tracking-[0.2em] text-ind-d">TX-4K7Q</div>
          <div className="mt-3 flex items-center justify-center gap-1.5 text-[13px] text-gray-600">
            <Icon name="shield" size={15} className="text-ind" /> {mxn(servicio.precio)} en custodia
          </div>
        </div>

        <div className="mt-5 flex w-full gap-2 text-[13px]">
          <div className="flex-1 rounded-xl bg-white px-3 py-2.5 font-bold text-gray-700">Cómo llegar</div>
          <div className="flex-1 rounded-xl bg-white px-3 py-2.5 font-bold text-gray-700">Agregar a calendario</div>
        </div>
      </Body>
      <BottomNav active="citas" items={navCliente} />
    </Screen>
  );
}

/* T09 · Taller: tablero del día */
const citas = [
  { hora: "Ahora", cliente: "María G.", auto: "Nissan Versa 2021", servicio: "Balatas delanteras · 45 min", actual: true },
  { hora: "17:00", cliente: "Keko · Unidad 0412", auto: "Nissan NV350 2022", servicio: "Cambio de aceite · 40 min" },
  { hora: "18:00", cliente: "Jorge R.", auto: "VW Jetta 2019", servicio: "Alineación y balanceo · 60 min" },
];

export function TallerHoy() {
  return (
    <Screen>
      <div className="flex items-center justify-between px-5 pb-2 pt-3">
        <div>
          <div className="text-[12px] text-gray-500">Jueves 17 de diciembre</div>
          <div className="text-[16px] font-bold">Frenos y Suspensión Narvarte</div>
        </div>
        <Tag>Score 96</Tag>
      </div>
      <Body className="pt-2">
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <div className="text-[12px] text-gray-500">Citas hoy</div>
            <div className="text-[26px] font-bold text-ind">8</div>
          </Card>
          <Card>
            <div className="text-[12px] text-gray-500">En custodia</div>
            <div className="text-[26px] font-bold text-yellow-600">$6,420</div>
          </Card>
          <Card>
            <div className="text-[12px] text-gray-500">Terminadas</div>
            <div className="text-[26px] font-bold text-gray-900">5</div>
          </Card>
          <Card>
            <div className="text-[12px] text-gray-500">Alertas</div>
            <div className="text-[26px] font-bold text-gray-900">0</div>
          </Card>
        </div>

        <div className="mb-2 mt-6 text-[14px] font-bold text-gray-700">Próximas citas</div>
        <div className="flex flex-col gap-2.5">
          {citas.map((c) => (
            <div key={c.cliente} className={`flex gap-3 rounded-2xl bg-white p-4 ${c.actual ? "border-2 border-ind" : "border border-line"}`}>
              <div className={`w-12 shrink-0 text-[13px] font-bold ${c.actual ? "text-ind" : "text-gray-500"}`}>{c.hora}</div>
              <div className="flex-1">
                <div className="text-[15px] font-bold">{c.cliente}</div>
                <div className="text-[13px] text-gray-500">{c.auto}</div>
                <div className="mt-0.5 text-[13px] text-gray-700">{c.servicio}</div>
              </div>
            </div>
          ))}
        </div>
      </Body>
      <Footer>
        <Button>
          <Icon name="qr" size={18} /> Escanear QR del cliente
        </Button>
      </Footer>
      <BottomNav active="hoy" items={navTaller} />
    </Screen>
  );
}
