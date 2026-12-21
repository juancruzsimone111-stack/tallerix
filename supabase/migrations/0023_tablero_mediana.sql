-- Ahorro contra la mediana del mercado y alertas de adicionales y garantías
CREATE OR REPLACE FUNCTION public.tablero_empresa(p_company uuid, p_desde date, p_hasta date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with med as (
    select ws.catalog_id, percentile_cont(0.5) within group (order by ws.price) as mediana
    from public.workshop_services ws join public.workshops w on w.id = ws.workshop_id
    where ws.active and w.status = 'activo' group by ws.catalog_id
  ), b as (
    select b.*, sc.category, sc.name as servicio, coalesce(med.mediana, (sc.price_min + sc.price_max) / 2.0) as mediana, cc.name as centro
    from public.bookings b
    join public.workshop_services ws on ws.id = b.workshop_service_id
    join public.service_catalog sc on sc.id = ws.catalog_id
    left join med on med.catalog_id = sc.id
    left join public.vehicles v on v.id = b.vehicle_id
    left join public.cost_centers cc on cc.id = coalesce(b.cost_center_id, v.cost_center_id)
    where b.company_id = p_company
      and (b.scheduled_at at time zone 'America/Mexico_City')::date between p_desde and p_hasta
  ), ok as (select * from b where status = 'aprobada')
  select jsonb_build_object(
    'gasto', coalesce((select sum(price) from ok), 0),
    'servicios', (select count(*) from ok),
    'ticket_promedio', coalesce((select round(avg(price), 2) from ok), 0),
    'ahorro_vs_mercado', coalesce((select round(sum(mediana - price)::numeric, 2) from ok), 0),
    'vehiculos_atendidos', (select count(distinct vehicle_id) from ok),
    'citas_activas', (select count(*) from b where status in ('confirmada','en_taller','en_proceso','terminada')),
    'por_aprobar', (select count(*) from b where status = 'terminada'),
    'por_aprobar_gestor', (select count(*) from b where approval_status = 'pendiente' and status = 'pendiente_pago'),
    'adicionales_pendientes', (select count(*) from public.booking_extras x join public.bookings bb on bb.id = x.booking_id where bb.company_id = p_company and x.status = 'propuesto'),
    'garantias_abiertas', (select count(*) from public.warranties g join public.bookings bb on bb.id = g.booking_id where bb.company_id = p_company and g.claimed_at is not null and coalesce(g.status, '') <> 'resuelta'),
    'disputas', (select count(*) from b where status = 'en_disputa'),
    'canceladas', (select count(*) from b where status = 'cancelada'),
    'penalizaciones', coalesce((select sum(p.amount) from public.penalties p join b on b.id = p.booking_id where p.target = 'empresa'), 0),
    'por_categoria', coalesce((select jsonb_agg(jsonb_build_object('nombre', category, 'monto', m) order by m desc) from (select category, sum(price) m from ok group by category) x), '[]'),
    'por_centro', coalesce((select jsonb_agg(jsonb_build_object('nombre', coalesce(centro, 'Sin centro'), 'monto', m) order by m desc) from (select centro, sum(price) m from ok group by centro) x), '[]'),
    'por_mes', coalesce((select jsonb_agg(jsonb_build_object('mes', mes, 'monto', m) order by mes) from (select to_char(scheduled_at at time zone 'America/Mexico_City', 'YYYY-MM') mes, sum(price) m from ok group by 1) x), '[]'),
    'top_vehiculos', coalesce((select jsonb_agg(jsonb_build_object('vehiculo', nombre, 'monto', m, 'servicios', n) order by m desc) from (
      select coalesce('Unidad ' || v.fleet_code, v.brand || ' ' || v.model) nombre, sum(ok.price) m, count(*) n
      from ok join public.vehicles v on v.id = ok.vehicle_id group by 1 order by 2 desc limit 5) x), '[]')
  );
$function$;
