import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const STAFF_ROLES = ["nurse", "doctor", "admin"] as const;
type StaffRole = (typeof STAFF_ROLES)[number];

async function assertAdmin(supabase: any, userId: string) {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
  const roles = (data ?? []).map((r: { role: string }) => r.role);
  if (!roles.includes("admin")) throw new Error("Admin access required");
}

export const listStaff = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);

    const { data: roleRows, error: rErr } = await supabaseAdmin
      .from("user_roles")
      .select("user_id, role")
      .in("role", STAFF_ROLES as unknown as ("nurse" | "doctor" | "admin")[]);
    if (rErr) throw new Error(rErr.message);

    const userIds = Array.from(new Set((roleRows ?? []).map((r) => r.user_id)));
    if (userIds.length === 0) return { staff: [] };

    const { data: profiles, error: pErr } = await supabaseAdmin
      .from("profiles")
      .select("id, full_name")
      .in("id", userIds);
    if (pErr) throw new Error(pErr.message);

    // Fetch auth emails one by one (admin API has no bulk-by-id)
    const staff = await Promise.all(
      userIds.map(async (id) => {
        const { data: u } = await supabaseAdmin.auth.admin.getUserById(id);
        const profile = profiles?.find((p) => p.id === id);
        const userRoles = (roleRows ?? [])
          .filter((r) => r.user_id === id)
          .map((r) => r.role as StaffRole);
        return {
          id,
          email: u?.user?.email ?? "",
          fullName: profile?.full_name ?? "",
          roles: userRoles,
          disabled: !!u?.user?.banned_until,
        };
      }),
    );
    staff.sort((a, b) => a.fullName.localeCompare(b.fullName));
    return { staff };
  });

export const createStaffAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        email: z.string().email(),
        password: z.string().min(6).max(100),
        fullName: z.string().min(1).max(120),
        role: z.enum(["nurse", "doctor", "admin"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);

    const { data: created, error: cErr } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName, role: data.role },
    });
    if (cErr || !created.user) throw new Error(cErr?.message ?? "Failed to create account");

    // handle_new_user trigger inserts the role (defaults to nurse for non-patient).
    // Make sure the requested role is present.
    await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: created.user.id, role: data.role }, { onConflict: "user_id,role" });

    if (data.role !== "nurse") {
      // remove the default nurse row inserted by the trigger
      await supabaseAdmin
        .from("user_roles")
        .delete()
        .eq("user_id", created.user.id)
        .eq("role", "nurse");
    }

    return { ok: true, userId: created.user.id };
  });

export const setStaffRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        userId: z.string().uuid(),
        role: z.enum(["nurse", "doctor", "admin"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);

    // Replace all staff roles with the new one (patient role, if any, is left alone)
    await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", data.userId)
      .in("role", STAFF_ROLES as unknown as ("nurse" | "doctor" | "admin")[]);

    const { error } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: data.userId, role: data.role });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setStaffActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ userId: z.string().uuid(), active: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.userId === context.userId) throw new Error("You cannot deactivate yourself");

    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      ban_duration: data.active ? "none" : "876000h", // ~100 years = effectively disabled
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const resetStaffPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ userId: z.string().uuid(), password: z.string().min(6).max(100) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      password: data.password,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
