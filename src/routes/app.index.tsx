import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Users, FileText, Calendar, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/app/")({
  component: Overview,
});

function Overview() {
  const { user, role } = useAuth();
  const [stats, setStats] = useState({ patients: 0, ancMonth: 0, missed: 0 });

  useEffect(() => {
    (async () => {
      const startOfMonth = new Date(); startOfMonth.setDate(1); startOfMonth.setHours(0,0,0,0);
      const today = new Date().toISOString().slice(0, 10);
      const [{ count: patients }, { count: ancMonth }, { count: missed }] = await Promise.all([
        supabase.from("patients").select("*", { count: "exact", head: true }),
        supabase.from("antenatal_visits").select("*", { count: "exact", head: true }).gte("visit_date", startOfMonth.toISOString().slice(0,10)),
        supabase.from("antenatal_visits").select("*", { count: "exact", head: true }).lt("next_visit_date", today),
      ]);
      setStats({ patients: patients ?? 0, ancMonth: ancMonth ?? 0, missed: missed ?? 0 });
    })();
  }, []);

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold text-primary">Welcome back</h1>
      <p className="text-muted-foreground mt-1">Quick overview of your facility activity.</p>

      <div className="grid gap-4 sm:grid-cols-3 mt-8">
        <Stat icon={Users} label="Patients registered" value={stats.patients} />
        <Stat icon={FileText} label="ANC visits this month" value={stats.ancMonth} />
        <Stat icon={AlertTriangle} label="Missed appointments" value={stats.missed} accent />
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <Link to="/app/patients" className="block rounded-xl border p-6 bg-card hover:shadow-[var(--shadow-elevated)] transition-shadow">
          <Users className="h-5 w-5 text-accent mb-2" />
          <h3 className="font-display text-lg font-semibold text-primary">Patient register</h3>
          <p className="text-sm text-muted-foreground mt-1">Search, register and update mothers in your facility.</p>
        </Link>
        {role === "admin" && (
          <Link to="/app/dashboard" className="block rounded-xl border p-6 bg-card hover:shadow-[var(--shadow-elevated)] transition-shadow">
            <Calendar className="h-5 w-5 text-accent mb-2" />
            <h3 className="font-display text-lg font-semibold text-primary">Facility analytics</h3>
            <p className="text-sm text-muted-foreground mt-1">Aggregate trends across your facility.</p>
          </Link>
        )}
      </div>

      <p className="text-xs text-muted-foreground mt-12">Signed in as {user?.email} · role {role}</p>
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
