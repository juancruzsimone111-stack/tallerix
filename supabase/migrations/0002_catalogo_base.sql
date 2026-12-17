-- Catálogo maestro inicial (precios de referencia CDMX en MXN sin IVA; a validar con la red de talleres)
insert into service_catalog (code, name, category, description, base_duration_min, price_min, price_max, fixed_price_eligible) values
('ACE-SINT',  'Cambio de aceite sintético y filtro',  'Mantenimiento', 'Aceite sintético según especificación del fabricante y filtro nuevo.', 40, 690, 1400, true),
('ACE-SEMI',  'Cambio de aceite semisintético y filtro','Mantenimiento','Aceite semisintético y filtro nuevo.', 40, 550, 1000, true),
('SRV-10K',   'Servicio de 10,000 km',                'Mantenimiento', 'Aceite, filtros de aceite y aire, revisión de niveles y frenos.', 90, 1200, 2500, true),
('SRV-30K',   'Servicio de 30,000 km',                'Mantenimiento', 'Incluye bujías, filtro de combustible y revisión completa.', 150, 2500, 5500, true),
('FRE-DEL',   'Cambio de balatas delanteras',         'Frenos',        'Balatas del eje delantero, mano de obra y revisión de discos.', 45, 650, 1400, true),
('FRE-TRA',   'Cambio de balatas traseras',           'Frenos',        'Balatas o zapatas del eje trasero.', 60, 650, 1500, true),
('FRE-DIS',   'Rectificado de discos delanteros',     'Frenos',        'Rectificado de ambos discos delanteros.', 60, 500, 900, true),
('ALI-BAL',   'Alineación y balanceo',                'Llantas',       'Alineación de ejes y balanceo de 4 ruedas.', 60, 450, 900, true),
('LLA-ROT',   'Rotación de llantas',                  'Llantas',       'Rotación de 4 llantas y ajuste de presión.', 30, 150, 350, true),
('BAT-CAM',   'Cambio de batería',                    'Eléctrico',     'Instalación y prueba de carga. La batería se cotiza según modelo.', 30, 250, 450, true),
('AFI-MAY',   'Afinación mayor',                      'Motor',         'Bujías, filtros, limpieza de inyectores y cuerpo de aceleración.', 180, 1800, 4000, true),
('ACE-TRA',   'Cambio de aceite de transmisión',      'Transmisión',   'Drenado y reposición de aceite de transmisión.', 60, 900, 2500, true),
('AA-REC',    'Recarga de aire acondicionado',        'Clima',         'Vacío, recarga de gas y prueba de fugas.', 60, 600, 1200, true),
('SUS-AMO',   'Cambio de amortiguadores delanteros',  'Suspensión',    'Par de amortiguadores delanteros y mano de obra.', 120, 2200, 5000, true),
('DIA-GEN',   'Diagnóstico general',                  'Diagnóstico',   'Escaneo computarizado y revisión. El arreglo se presupuesta aparte.', 60, 350, 800, false);
