import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

async function assertAdmin(supabase: any, userId: string) {
  const { data, error } = await supabase
    .from("user_roles").select("role").eq("user_id", userId);
  if (error) throw new Error(error.message);
  if (!(data ?? []).some((r: { role: string }) => r.role === "admin"))
    throw new Error("Admin access required");
}

type Row = { id: string; name: string; role: string; patients: number; anc: number; postnatal: number; labs: number; deliveries: number; referrals: number; total: number };

export const getStaffProductivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ days: z.number().int().min(1).max(365).default(30) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);

    const since = new Date(Date.now() - data.days * 86400000).toISOString();
    const sinceDate = since.slice(0, 10);

    // staff roster (nurse/doctor/admin)
    const { data: roleRows } = await supabaseAdmin
      .from("user_roles").select("user_id, role").in("role", ["nurse", "doctor", "admin"]);
    const staffIds = Array.from(new Set((roleRows ?? []).map((r) => r.user_id)));
    if (staffIds.length === 0) return { rows: [] as Row[], days: data.days };

    const { data: profiles } = await supabaseAdmin
      .from("profiles").select("id, full_name").in("id", staffIds);

    const [pat, anc, post, lab, del, ref] = await Promise.all([
      supabaseAdmin.from("patients").select("created_by").gte("created_at", since).not("created_by", "is", null),
      supabaseAdmin.from("antenatal_visits").select("nurse_id").gte("visit_date", sinceDate).not("nurse_id", "is", null),
      supabaseAdmin.from("postnatal_visits").select("worker_id").gte("visit_date", sinceDate).not("worker_id", "is", null),
      supabaseAdmin.from("lab_results").select("recorded_by").gte("test_date", sinceDate).not("recorded_by", "is", null),
      supabaseAdmin.from("deliveries").select("worker_id").gte("delivery_date", sinceDate).not("worker_id", "is", null),
      supabaseAdmin.from("referrals").select("created_by").gte("created_at", since).not("created_by", "is", null),
    ]);

    const tally = (arr: any[] | null | undefined, key: string) => {
      const m = new Map<string, number>();
      for (const r of arr ?? []) {
        const id = r[key]; if (!id) continue;
        m.set(id, (m.get(id) ?? 0) + 1);
      }
      return m;
    };
    const tPat = tally(pat.data, "created_by");
    const tAnc = tally(anc.data, "nurse_id");
    const tPost = tally(post.data, "worker_id");
    const tLab = tally(lab.data, "recorded_by");
    const tDel = tally(del.data, "worker_id");
    const tRef = tally(ref.data, "created_by");

    const rows: Row[] = staffIds.map((id) => {
      const profile = profiles?.find((p) => p.id === id);
      const role = (roleRows ?? []).find((r) => r.user_id === id)?.role ?? "";
      const patients = tPat.get(id) ?? 0;
      const ancN = tAnc.get(id) ?? 0;
      const postN = tPost.get(id) ?? 0;
      const labs = tLab.get(id) ?? 0;
      const deliveries = tDel.get(id) ?? 0;
      const referrals = tRef.get(id) ?? 0;
      return {
        id,
        name: profile?.full_name || "(no name)",
        role,
        patients, anc: ancN, postnatal: postN, labs, deliveries, referrals,
        total: patients + ancN + postN + labs + deliveries + referrals,
      };
    });
    rows.sort((a, b) => b.total - a.total);
    return { rows, days: data.days };
  });
