import { redirect } from "next/navigation";
import { authClient } from "./supabase-server";
import { db } from "./db";

export type Usuario = {
  id: string;
  email: string;
  nombre: string | null;
  tema: "auto" | "claro" | "oscuro";
  /** Equipo de Tallerix: ve el panel de administración. */
  esAdmin: boolean;
  /** Cliente particular: tiene autos propios (sin empresa). */
  autosPropios: number;
  empresas: { id: string; nombre: string; rol: "admin" | "conductor" }[];
  talleres: { id: string; nombre: string }[];
};

/** Usuario con sesión y a qué empresas y talleres tiene acceso. null si no hay sesión. */
export async function usuarioActual(): Promise<Usuario | null> {
  const { data } = await (await authClient()).auth.getUser();
  if (!data.user) return null;
  const id = data.user.id;
  const [perfil, miembros, talleres] = await Promise.all([
    db().from("profiles").select("full_name, theme, role").eq("id", id).maybeSingle(),
    db().from("company_members").select("member_role, companies(id, legal_name)").eq("profile_id", id),
    db().from("workshops").select("id, name").eq("owner_profile_id", id),
  ]);
  const { count: autosPropios } = await db().from("vehicles").select("id", { count: "exact", head: true }).eq("owner_profile_id", id).is("company_id", null).is("archived_at", null);
  type Miembro = { member_role: "admin" | "conductor"; companies: { id: string; legal_name: string } | null };
  return {
    id,
    email: data.user.email ?? "",
    nombre: perfil.data?.full_name ?? null,
    tema: (perfil.data?.theme as Usuario["tema"]) ?? "auto",
    esAdmin: perfil.data?.role === "admin",
    autosPropios: autosPropios ?? 0,
    empresas: ((miembros.data ?? []) as unknown as Miembro[])
      .filter((m) => m.companies)
      .map((m) => ({ id: m.companies!.id, nombre: m.companies!.legal_name, rol: m.member_role })),
    talleres: (talleres.data ?? []).map((t) => ({ id: t.id, nombre: t.name })),
  };
}

export async function requiereUsuario() {
  const u = await usuarioActual();
  if (!u) redirect("/entrar");
  return u;
}

/** Empresa con la que trabaja el usuario (la primera; el cambio de empresa llega después). */
export async function requiereEmpresa() {
  const u = await requiereUsuario();
  const empresa = u.empresas[0];
  if (!empresa) redirect("/inicio");
  return { u, empresa };
}

export async function requiereTaller() {
  const u = await requiereUsuario();
  const taller = u.talleres[0];
  if (!taller) redirect("/inicio");
  return { u, taller };
}

/** Solo administradores de la empresa (back office de flota). */
export async function requiereAdminEmpresa() {
  const r = await requiereEmpresa();
  if (r.empresa.rol !== "admin") redirect("/empresa");
  return r;
}

/** Solo el equipo de Tallerix. */
export async function requiereAdminTallerix() {
  const u = await requiereUsuario();
  if (!u.esAdmin) redirect("/inicio");
  return u;
}

/** Vehículos que puede ver un conductor (los que tiene asignados). null = todos (administrador). */
export async function vehiculosVisibles(empresa: { id: string; rol: string }, usuarioId: string) {
  if (empresa.rol === "admin") return null;
  const { data } = await db().from("vehicles").select("id").eq("company_id", empresa.id).eq("driver_profile_id", usuarioId);
  return (data ?? []).map((v) => v.id);
}

/** Cliente particular: si aún no tiene autos, lo manda a registrarse. */
export async function requiereParticular() {
  const u = await requiereUsuario();
  if (!u.autosPropios) redirect("/registro/particular");
  return u;
}
