import { redirect } from "next/navigation";
import { authClient } from "./supabase-server";
import { db } from "./db";

export type Usuario = {
  id: string;
  email: string;
  nombre: string | null;
  tema: "auto" | "claro" | "oscuro";
  empresas: { id: string; nombre: string; rol: "admin" | "conductor" }[];
  talleres: { id: string; nombre: string }[];
};

/** Usuario con sesión y a qué empresas y talleres tiene acceso. null si no hay sesión. */
export async function usuarioActual(): Promise<Usuario | null> {
  const { data } = await (await authClient()).auth.getUser();
  if (!data.user) return null;
  const id = data.user.id;
  const [perfil, miembros, talleres] = await Promise.all([
    db().from("profiles").select("full_name, theme").eq("id", id).maybeSingle(),
    db().from("company_members").select("member_role, companies(id, legal_name)").eq("profile_id", id),
    db().from("workshops").select("id, name").eq("owner_profile_id", id),
  ]);
  type Miembro = { member_role: "admin" | "conductor"; companies: { id: string; legal_name: string } | null };
  return {
    id,
    email: data.user.email ?? "",
    nombre: perfil.data?.full_name ?? null,
    tema: (perfil.data?.theme as Usuario["tema"]) ?? "auto",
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
