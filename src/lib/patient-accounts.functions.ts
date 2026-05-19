import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

async function assertStaff(supabase: any, userId: string) {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
  const roles = (data ?? []).map((r: { role: string }) => r.role);
  if (!roles.some((r: string) => r === "nurse" || r === "doctor" || r === "admin")) {
    throw new Error("Only staff can manage patient accounts");
  }
  return roles;
}

export const createPatientAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        patientId: z.string().uuid(),
        email: z.string().email(),
        password: z.string().min(6).max(100),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertStaff(context.supabase, context.userId);

    // Make sure the patient exists and isn't already linked
    const { data: patient, error: pErr } = await supabaseAdmin
      .from("patients")
      .select("id, user_id, name")
      .eq("id", data.patientId)
      .maybeSingle();
    if (pErr) throw new Error(pErr.message);
    if (!patient) throw new Error("Patient not found");
    if (patient.user_id) throw new Error("Patient already has an account");

    // Create the auth user (email pre-confirmed so she can sign in immediately)
    const { data: created, error: cErr } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: patient.name, role: "patient" },
    });
    if (cErr || !created.user) throw new Error(cErr?.message ?? "Failed to create account");

    const newUserId = created.user.id;

    // Ensure patient role row exists (the handle_new_user trigger should do this,
    // but be defensive in case it doesn't fire on admin.createUser).
    await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: newUserId, role: "patient" }, { onConflict: "user_id,role" });

    // Link the patient record
    const { error: uErr } = await supabaseAdmin
      .from("patients")
      .update({ user_id: newUserId })
      .eq("id", data.patientId);
    if (uErr) {
      // best-effort rollback
      await supabaseAdmin.auth.admin.deleteUser(newUserId);
      throw new Error(uErr.message);
    }

    return { ok: true, userId: newUserId };
  });

export const resetPatientPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        patientId: z.string().uuid(),
        password: z.string().min(6).max(100),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const roles = await assertStaff(context.supabase, context.userId);
    if (!roles.includes("admin")) {
      throw new Error("Only an admin can reset patient passwords");
    }

    const { data: patient, error: pErr } = await supabaseAdmin
      .from("patients")
      .select("user_id")
      .eq("id", data.patientId)
      .maybeSingle();
    if (pErr) throw new Error(pErr.message);
    if (!patient?.user_id) throw new Error("Patient has no linked account");

    const { error } = await supabaseAdmin.auth.admin.updateUserById(patient.user_id, {
      password: data.password,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
