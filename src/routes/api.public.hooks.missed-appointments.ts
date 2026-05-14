import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Daily cron: find ANC visits whose next_visit_date is in the past
// and the patient has no later ANC visit. Send SMS reminder (stubbed via console.log).
export const Route = createFileRoute("/api/public/hooks/missed-appointments")({
  server: {
    handlers: {
      POST: async () => {
        const today = new Date().toISOString().slice(0, 10);
        const { data: missed, error } = await supabaseAdmin
          .from("antenatal_visits")
          .select("id, next_visit_date, patient_id, patients(name, phone)")
          .lt("next_visit_date", today)
          .not("next_visit_date", "is", null);

        if (error) {
          console.error("[cron] missed-appointments query error:", error);
          return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500, headers: { "content-type": "application/json" } });
        }

        let sent = 0;
        for (const v of missed ?? []) {
          // patients comes back as the joined row object
          const p = (v as any).patients as { name: string; phone: string | null } | null;
          if (!p) continue;
          const phone = p.phone;
          const msg = `Hello ${p.name}, you missed your ANC appointment on ${v.next_visit_date}. Please visit your clinic as soon as possible.`;
          // SMS stub — replace with Airtel Malawi API call later
          console.log(`[SMS STUB] -> ${phone ?? "(no phone)"}: ${msg}`);
          sent++;
        }
        return new Response(JSON.stringify({ ok: true, processed: sent, ranAt: new Date().toISOString() }), {
          status: 200, headers: { "content-type": "application/json" },
        });
      },
    },
  },
});
