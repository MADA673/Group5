import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CalendarClock, Stethoscope, Baby, ArrowRightLeft, Lightbulb } from "lucide-react";

export const Route = createFileRoute("/patient/")({
  component: PatientHome,
});

interface Patient {
  id: string; name: string; phone: string | null; village: string | null; district: string | null;
  trimester: number | null; dob: string | null; condition: "normal" | "monitor" | "critical";
}
interface Anc { id: string; visit_date: string; weight: number | null; bp: string | null; lab_results: string | null; medications: string | null; next_visit_date: string | null; }
interface Delivery { id: string; delivery_date: string; type: string | null; outcome: string | null; complications: string | null; }
interface Postnatal { id: string; visit_date: string; baby_weight: number | null; mother_notes: string | null; }
interface Referral { id: string; reason: string | null; status: string; to_facility: { name: string } | null; }
interface Tip { id: string; stage: string; title: string; body: string; }

function daysUntil(dateStr: string) {
  const d = new Date(dateStr).getTime();
  const now = new Date().setHours(0, 0, 0, 0);
  return Math.round((d - now) / (1000 * 60 * 60 * 24));
}

function PatientHome() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [anc, setAnc] = useState<Anc[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [postnatal, setPostnatal] = useState<Postnatal[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [tips, setTips] = useState<Tip[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: p } = await supabase
        .from("patients")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      setPatient((p as Patient | null) ?? null);

      if (p) {
        const [{ data: a }, { data: d }, { data: pn }, { data: r }] = await Promise.all([
          supabase.from("antenatal_visits").select("*").eq("patient_id", p.id).order("visit_date", { ascending: false }),
          supabase.from("deliveries").select("*").eq("patient_id", p.id).order("delivery_date", { ascending: false }),
          supabase.from("postnatal_visits").select("*").eq("patient_id", p.id).order("visit_date", { ascending: false }),
          supabase.from("referrals").select("id,reason,status,to_facility:facilities!referrals_to_facility_id_fkey(name)").eq("patient_id", p.id).order("created_at", { ascending: false }),
        ]);
        setAnc((a as Anc[]) ?? []);
        setDeliveries((d as Delivery[]) ?? []);
        setPostnatal((pn as Postnatal[]) ?? []);
        setReferrals((r as unknown as Referral[]) ?? []);

        const stage = (d && d.length > 0)
          ? "postnatal"
          : `trimester_${p.trimester ?? 1}`;
        const { data: t } = await supabase.from("health_tips").select("*").eq("stage", stage);
        setTips((t as Tip[]) ?? []);
      }
      setLoading(false);
    })();
  }, [user]);

  if (loading) return <p className="text-muted-foreground">Loading your records…</p>;

  if (!patient) {
    return (
      <Card className="p-6">
        <h1 className="font-display text-xl font-semibold text-primary">Welcome to My Care Journey</h1>
        <p className="text-sm text-muted-foreground mt-2">
          Your account isn't linked to a patient record yet. Please visit your facility and ask the nurse to link
          your account using your email: <strong>{user?.email}</strong>.
        </p>
      </Card>
    );
  }

  const nextVisit = anc.find((v) => v.next_visit_date)?.next_visit_date ?? null;
  const conditionStyles: Record<Patient["condition"], string> = {
    normal: "bg-emerald-100 text-emerald-800 border-emerald-200",
    monitor: "bg-amber-100 text-amber-900 border-amber-200",
    critical: "bg-red-100 text-red-800 border-red-200",
  };

  return (
    <div className="space-y-6">
      {patient.condition === "critical" && (
        <div className="rounded-md border border-red-300 bg-red-50 p-4 flex gap-3">
          <AlertTriangle className="h-5 w-5 text-red-700 mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold text-red-800">Your condition is marked critical</p>
            <p className="text-sm text-red-700 mt-1">Please go to your nearest health facility as soon as possible.</p>
          </div>
        </div>
      )}

      <Card className="p-6">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold text-primary">Hello, {patient.name}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {patient.village || "—"}, {patient.district || "—"}
              {patient.dob ? ` · DOB ${patient.dob}` : ""}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            {patient.trimester && deliveries.length === 0 && (
              <Badge variant="secondary">Trimester {patient.trimester}</Badge>
            )}
            {deliveries.length > 0 && <Badge variant="secondary">Postnatal</Badge>}
            <span className={`text-xs px-2 py-1 rounded-md border capitalize ${conditionStyles[patient.condition]}`}>
              {patient.condition}
            </span>
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <div className="flex items-center gap-2 mb-3">
          <CalendarClock className="h-4 w-4 text-accent" />
          <h2 className="font-semibold text-primary">Next appointment</h2>
        </div>
        {nextVisit ? (
          <p className="text-sm">
            <strong>{nextVisit}</strong>
            <span className="text-muted-foreground"> — {(() => {
              const n = daysUntil(nextVisit);
              if (n === 0) return "today";
              if (n > 0) return `in ${n} day${n === 1 ? "" : "s"}`;
              return `${Math.abs(n)} day${Math.abs(n) === 1 ? "" : "s"} overdue — please visit the facility`;
            })()}</span>
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">No appointment scheduled yet.</p>
        )}
      </Card>

      <Card className="p-6">
        <div className="flex items-center gap-2 mb-3">
          <Lightbulb className="h-4 w-4 text-accent" />
          <h2 className="font-semibold text-primary">Health tips for you</h2>
        </div>
        {tips.length === 0 ? (
          <p className="text-sm text-muted-foreground">No tips available yet.</p>
        ) : (
          <ul className="space-y-3">
            {tips.map((t) => (
              <li key={t.id} className="border-l-2 border-accent pl-3">
                <p className="text-sm font-semibold text-foreground">{t.title}</p>
                <p className="text-sm text-muted-foreground">{t.body}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-6">
        <div className="flex items-center gap-2 mb-3">
          <Stethoscope className="h-4 w-4 text-accent" />
          <h2 className="font-semibold text-primary">My antenatal visits ({anc.length})</h2>
        </div>
        {anc.length === 0 ? (
          <p className="text-sm text-muted-foreground">No visits recorded yet.</p>
        ) : (
          <ul className="space-y-3">
            {anc.map((v) => (
              <li key={v.id} className="text-sm border-b border-border pb-3 last:border-b-0 last:pb-0">
                <div className="flex justify-between">
                  <strong>{v.visit_date}</strong>
                  {v.next_visit_date && <span className="text-xs text-muted-foreground">Next: {v.next_visit_date}</span>}
                </div>
                <div className="grid grid-cols-2 gap-1 mt-2 text-muted-foreground">
                  <span>Weight: {v.weight ?? "—"} kg</span>
                  <span>BP: {v.bp ?? "—"}</span>
                  {v.lab_results && <span className="col-span-2">Labs: {v.lab_results}</span>}
                  {v.medications && <span className="col-span-2">Meds: {v.medications}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {deliveries.length > 0 && (
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-3">
            <Baby className="h-4 w-4 text-accent" />
            <h2 className="font-semibold text-primary">My delivery</h2>
          </div>
          {deliveries.map((d) => (
            <div key={d.id} className="text-sm">
              <p><strong>{d.delivery_date}</strong> · {d.type ?? "—"} · {d.outcome ?? "—"}</p>
              {d.complications && <p className="text-muted-foreground mt-1">Complications: {d.complications}</p>}
            </div>
          ))}
        </Card>
      )}

      {postnatal.length > 0 && (
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-3">
            <Baby className="h-4 w-4 text-accent" />
            <h2 className="font-semibold text-primary">Postnatal visits ({postnatal.length})</h2>
          </div>
          <ul className="space-y-3">
            {postnatal.map((p) => (
              <li key={p.id} className="text-sm border-b border-border pb-3 last:border-b-0 last:pb-0">
                <strong>{p.visit_date}</strong> · Baby weight: {p.baby_weight ?? "—"} kg
                {p.mother_notes && <p className="text-muted-foreground mt-1">{p.mother_notes}</p>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {referrals.length > 0 && (
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-3">
            <ArrowRightLeft className="h-4 w-4 text-accent" />
            <h2 className="font-semibold text-primary">Referrals</h2>
          </div>
          <ul className="space-y-3">
            {referrals.map((r) => (
              <li key={r.id} className="text-sm border-b border-border pb-3 last:border-b-0 last:pb-0">
                <div className="flex justify-between">
                  <strong>{r.to_facility?.name ?? "—"}</strong>
                  <span className="text-xs uppercase tracking-wide text-accent">{r.status}</span>
                </div>
                {r.reason && <p className="text-muted-foreground mt-1">{r.reason}</p>}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
