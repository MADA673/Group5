import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Users, FileText, AlertTriangle, Activity } from "lucide-react";

export const Route = createFileRoute("/app/dashboard")({
  component: AdminDashboard,
});

function AdminDashboard() {
  const { role, loading } = useAuth();
  const navigate = useNavigate();
  const [s, setS] = useState({ patients: 0, ancMonth: 0, missed: 0, highRisk: 0, facilities: 0 });

  useEffect(() => {
    if (!loading && role !== "admin") navigate({ to: "/app" });
  }, [role, loading, navigate]);

  useEffect(() => {
    if (role !== "admin") return;
    (async () => {
      const startOfMonth = new Date(); startOfMonth.setDate(1); startOfMonth.setHours(0,0,0,0);
      const today = new Date().toISOString().slice(0, 10);
      const [{ count: patients }, { count: ancMonth }, { count: missed }, { count: highRisk }, { count: facilities }] = await Promise.all([
        supabase.from("patients").select("*", { count: "exact", head: true }),
        supabase.from("antenatal_visits").select("*", { count: "exact", head: true }).gte("visit_date", startOfMonth.toISOString().slice(0,10)),
        supabase.from("antenatal_visits").select("*", { count: "exact", head: true }).lt("next_visit_date", today),
        supabase.from("referrals").select("*", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("facilities").select("*", { count: "exact", head: true }),
      ]);
      setS({ patients: patients ?? 0, ancMonth: ancMonth ?? 0, missed: missed ?? 0, highRisk: highRisk ?? 0, facilities: facilities ?? 0 });
    })();
  }, [role]);

  if (role !== "admin") return null;

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold text-primary">Facility analytics</h1>
      <p className="text-muted-foreground mt-1">Live snapshot across all facilities.</p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mt-8">
        <Stat icon={Users} label="Total patients" value={s.patients} />
        <Stat icon={FileText} label="ANC visits this month" value={s.ancMonth} />
        <Stat icon={AlertTriangle} label="Missed appointments" value={s.missed} accent />
        <Stat icon={Activity} label="High-risk (open referrals)" value={s.highRisk} />
      </div>

      <Card className="mt-8 p-6">
        <h2 className="font-display text-xl font-semibold text-primary">Facilities</h2>
        <p className="text-sm text-muted-foreground mt-1">{s.facilities} facility(ies) registered.</p>
      </Card>
    </div>
  );
}

function Stat({ icon: Icon, label, value, accent }: { icon: typeof Users; label: string; value: number; accent?: boolean }) {
  return (
    <Card className="p-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className={`mt-2 font-display text-4xl font-semibold ${accent ? "text-destructive" : "text-primary"}`}>{value}</p>
        </div>
        <Icon className={`h-5 w-5 ${accent ? "text-destructive" : "text-accent"}`} />
      </div>
    </Card>
  );
}
