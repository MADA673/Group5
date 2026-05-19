import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, Plus } from "lucide-react";
import { sendSms } from "@/lib/sms";
import { useAuth } from "@/lib/auth";
import { createPatientAccount, resetPatientPassword } from "@/lib/patient-accounts.functions";

export const Route = createFileRoute("/app/patients/$id")({
  component: PatientProfile,
});

interface Patient {
  id: string; name: string; phone: string | null; village: string | null;
  district: string | null; trimester: number | null; dob: string | null;
  user_id: string | null; condition: "normal" | "monitor" | "critical";
}

function PatientProfile() {
  const { id } = Route.useParams();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [anc, setAnc] = useState<any[]>([]);
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [postnatal, setPostnatal] = useState<any[]>([]);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [facilities, setFacilities] = useState<{ id: string; name: string }[]>([]);

  const load = useCallback(async () => {
    const [{ data: p }, { data: a }, { data: d }, { data: pn }, { data: r }, { data: f }] = await Promise.all([
      supabase.from("patients").select("*").eq("id", id).maybeSingle(),
      supabase.from("antenatal_visits").select("*").eq("patient_id", id).order("visit_date", { ascending: false }),
      supabase.from("deliveries").select("*").eq("patient_id", id).order("delivery_date", { ascending: false }),
      supabase.from("postnatal_visits").select("*").eq("patient_id", id).order("visit_date", { ascending: false }),
      supabase.from("referrals").select("*, from_facility:facilities!referrals_from_facility_id_fkey(name), to_facility:facilities!referrals_to_facility_id_fkey(name)").eq("patient_id", id).order("created_at", { ascending: false }),
      supabase.from("facilities").select("id,name").order("name"),
    ]);
    setPatient(p as Patient | null);
    setAnc(a ?? []); setDeliveries(d ?? []); setPostnatal(pn ?? []); setReferrals(r ?? []); setFacilities(f ?? []);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (!patient) return <div className="text-muted-foreground">Loading…</div>;

  return (
    <div>
      <Link to="/app/patients" className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-4">
        <ArrowLeft className="h-3 w-3" /> Back to patients
      </Link>

      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-primary">{patient.name}</h1>
          <p className="text-muted-foreground mt-1">
            {patient.phone || "no phone"} · {patient.village || "—"}, {patient.district || "—"}
            {patient.trimester ? ` · Trimester ${patient.trimester}` : ""}
            {patient.dob ? ` · DOB ${patient.dob}` : ""}
          </p>
        </div>
      </div>

      <AccountConditionPanel patient={patient} onSaved={load} />

      <Tabs defaultValue="anc" className="mt-8">
        <TabsList>
          <TabsTrigger value="anc">ANC ({anc.length})</TabsTrigger>
          <TabsTrigger value="delivery">Delivery ({deliveries.length})</TabsTrigger>
          <TabsTrigger value="postnatal">Postnatal ({postnatal.length})</TabsTrigger>
          <TabsTrigger value="referrals">Referrals ({referrals.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="anc" className="space-y-3">
          <AncForm patientId={id} phone={patient.phone} onSaved={load} />
          {anc.map((v) => (
            <Card key={v.id} className="p-4">
              <div className="flex justify-between text-sm">
                <strong>{v.visit_date}</strong>
                {v.next_visit_date && <span className="text-muted-foreground">Next: {v.next_visit_date}</span>}
              </div>
              <div className="text-sm mt-2 grid grid-cols-2 gap-2 text-muted-foreground">
                <span>Weight: {v.weight ?? "—"} kg</span>
                <span>BP: {v.bp ?? "—"}</span>
                <span className="col-span-2">Labs: {v.lab_results ?? "—"}</span>
                <span className="col-span-2">Meds: {v.medications ?? "—"}</span>
              </div>
            </Card>
          ))}
          {anc.length === 0 && <p className="text-sm text-muted-foreground">No ANC visits recorded.</p>}
        </TabsContent>

        <TabsContent value="delivery" className="space-y-3">
          <DeliveryForm patientId={id} onSaved={load} />
          {deliveries.map((v) => (
            <Card key={v.id} className="p-4 text-sm">
              <strong>{v.delivery_date}</strong> · {v.type ?? "—"} · {v.outcome ?? "—"}
              {v.complications && <p className="text-muted-foreground mt-1">Complications: {v.complications}</p>}
            </Card>
          ))}
          {deliveries.length === 0 && <p className="text-sm text-muted-foreground">No delivery recorded.</p>}
        </TabsContent>

        <TabsContent value="postnatal" className="space-y-3">
          <PostnatalForm patientId={id} onSaved={load} />
          {postnatal.map((v) => (
            <Card key={v.id} className="p-4 text-sm">
              <strong>{v.visit_date}</strong> · Baby weight: {v.baby_weight ?? "—"} kg
              {v.mother_notes && <p className="text-muted-foreground mt-1">Notes: {v.mother_notes}</p>}
            </Card>
          ))}
          {postnatal.length === 0 && <p className="text-sm text-muted-foreground">No postnatal visits.</p>}
        </TabsContent>

        <TabsContent value="referrals" className="space-y-3">
          <ReferralForm patientId={id} facilities={facilities} onSaved={load} />
          {referrals.map((r) => (
            <Card key={r.id} className="p-4 text-sm">
              <div className="flex justify-between">
                <strong>{r.to_facility?.name ?? "—"}</strong>
                <span className="text-xs uppercase tracking-wide text-accent">{r.status}</span>
              </div>
              <p className="text-muted-foreground mt-1">From: {r.from_facility?.name ?? "—"} · {r.reason ?? "no reason"}</p>
            </Card>
          ))}
          {referrals.length === 0 && <p className="text-sm text-muted-foreground">No referrals.</p>}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function AncForm({ patientId, phone, onSaved }: { patientId: string; phone: string | null; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ visit_date: new Date().toISOString().slice(0,10), weight: "", bp: "", lab_results: "", medications: "", next_visit_date: "" });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await supabase.from("antenatal_visits").insert({
      patient_id: patientId, nurse_id: auth.user!.id,
      visit_date: f.visit_date,
      weight: f.weight ? Number(f.weight) : null,
      bp: f.bp || null, lab_results: f.lab_results || null, medications: f.medications || null,
      next_visit_date: f.next_visit_date || null,
    });
    if (error) return toast.error(error.message);
    if (f.next_visit_date) sendSms(phone, `Reminder: your next ANC visit is on ${f.next_visit_date}.`);
    toast.success("ANC visit saved");
    setOpen(false);
    setF({ visit_date: new Date().toISOString().slice(0,10), weight: "", bp: "", lab_results: "", medications: "", next_visit_date: "" });
    onSaved();
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-2" />Record ANC visit</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Record antenatal visit</DialogTitle></DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Visit date</Label><Input type="date" required value={f.visit_date} onChange={(e) => setF({ ...f, visit_date: e.target.value })} /></div>
            <div><Label>Weight (kg)</Label><Input type="number" step="0.1" value={f.weight} onChange={(e) => setF({ ...f, weight: e.target.value })} /></div>
          </div>
          <div><Label>Blood pressure</Label><Input placeholder="e.g. 120/80" value={f.bp} onChange={(e) => setF({ ...f, bp: e.target.value })} /></div>
          <div><Label>Lab results</Label><Textarea value={f.lab_results} onChange={(e) => setF({ ...f, lab_results: e.target.value })} /></div>
          <div><Label>Medications</Label><Textarea value={f.medications} onChange={(e) => setF({ ...f, medications: e.target.value })} /></div>
          <div><Label>Next visit date</Label><Input type="date" value={f.next_visit_date} onChange={(e) => setF({ ...f, next_visit_date: e.target.value })} /></div>
          <Button type="submit" className="w-full">Save visit</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeliveryForm({ patientId, onSaved }: { patientId: string; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ delivery_date: new Date().toISOString().slice(0,10), type: "", outcome: "", complications: "" });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await supabase.from("deliveries").insert({
      patient_id: patientId, worker_id: auth.user!.id,
      delivery_date: f.delivery_date, type: f.type || null, outcome: f.outcome || null, complications: f.complications || null,
    });
    if (error) return toast.error(error.message);
    toast.success("Delivery saved");
    setOpen(false);
    onSaved();
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-2" />Record delivery</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Record delivery</DialogTitle></DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <div><Label>Delivery date</Label><Input type="date" required value={f.delivery_date} onChange={(e) => setF({ ...f, delivery_date: e.target.value })} /></div>
          <div><Label>Type</Label>
            <Select value={f.type} onValueChange={(v) => setF({ ...f, type: v })}>
              <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Spontaneous Vaginal">Spontaneous Vaginal</SelectItem>
                <SelectItem value="Caesarean">Caesarean</SelectItem>
                <SelectItem value="Assisted">Assisted</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>Outcome</Label>
            <Select value={f.outcome} onValueChange={(v) => setF({ ...f, outcome: v })}>
              <SelectTrigger><SelectValue placeholder="Select outcome" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Live birth">Live birth</SelectItem>
                <SelectItem value="Stillbirth">Stillbirth</SelectItem>
                <SelectItem value="Maternal death">Maternal death</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>Complications</Label><Textarea value={f.complications} onChange={(e) => setF({ ...f, complications: e.target.value })} /></div>
          <Button type="submit" className="w-full">Save delivery</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PostnatalForm({ patientId, onSaved }: { patientId: string; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ visit_date: new Date().toISOString().slice(0,10), mother_notes: "", baby_weight: "" });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await supabase.from("postnatal_visits").insert({
      patient_id: patientId, worker_id: auth.user!.id,
      visit_date: f.visit_date, mother_notes: f.mother_notes || null,
      baby_weight: f.baby_weight ? Number(f.baby_weight) : null,
    });
    if (error) return toast.error(error.message);
    toast.success("Postnatal visit saved");
    setOpen(false);
    onSaved();
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-2" />Record postnatal visit</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Record postnatal visit</DialogTitle></DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <div><Label>Visit date</Label><Input type="date" required value={f.visit_date} onChange={(e) => setF({ ...f, visit_date: e.target.value })} /></div>
          <div><Label>Baby weight (kg)</Label><Input type="number" step="0.01" value={f.baby_weight} onChange={(e) => setF({ ...f, baby_weight: e.target.value })} /></div>
          <div><Label>Mother check-up notes</Label><Textarea value={f.mother_notes} onChange={(e) => setF({ ...f, mother_notes: e.target.value })} /></div>
          <Button type="submit" className="w-full">Save visit</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ReferralForm({ patientId, facilities, onSaved }: { patientId: string; facilities: { id: string; name: string }[]; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ to_facility_id: "", reason: "" });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f.to_facility_id) return toast.error("Select a facility");
    const { data: auth } = await supabase.auth.getUser();
    const profile = await supabase.from("profiles").select("facility_id").eq("id", auth.user!.id).maybeSingle();
    const { error } = await supabase.from("referrals").insert({
      patient_id: patientId, to_facility_id: f.to_facility_id,
      from_facility_id: profile.data?.facility_id ?? null,
      reason: f.reason || null, created_by: auth.user!.id,
    });
    if (error) return toast.error(error.message);
    toast.success("Referral created");
    setOpen(false);
    setF({ to_facility_id: "", reason: "" });
    onSaved();
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-2" />Refer patient</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Refer to another facility</DialogTitle></DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <div><Label>Refer to</Label>
            <Select value={f.to_facility_id} onValueChange={(v) => setF({ ...f, to_facility_id: v })}>
              <SelectTrigger><SelectValue placeholder="Select facility" /></SelectTrigger>
              <SelectContent>
                {facilities.map((fac) => <SelectItem key={fac.id} value={fac.id}>{fac.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div><Label>Reason</Label><Textarea required value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></div>
          <Button type="submit" className="w-full">Send referral</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AccountConditionPanel({ patient, onSaved }: { patient: Patient; onSaved: () => void }) {
  const [linkedUserId, setLinkedUserId] = useState(patient.user_id ?? "");
  const [condition, setCondition] = useState<Patient["condition"]>(patient.condition);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const update: { user_id: string | null; condition: Patient["condition"] } = {
      user_id: linkedUserId.trim() || null,
      condition,
    };
    const { error } = await supabase.from("patients").update(update).eq("id", patient.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Account & condition updated");
    onSaved();
  }

  return (
    <Card className="p-4 mt-6">
      <div className="grid md:grid-cols-3 gap-4 items-end">
        <div className="md:col-span-2">
          <Label>Mother's account user ID (optional)</Label>
          <Input
            placeholder="Paste her auth user ID after she signs up"
            value={linkedUserId}
            onChange={(e) => setLinkedUserId(e.target.value)}
          />
          <p className="text-xs text-muted-foreground mt-1">
            Ask the mother to create an "Expectant mother" account, then paste her user ID here so she can see her records.
          </p>
        </div>
        <div>
          <Label>Condition</Label>
          <Select value={condition} onValueChange={(v) => setCondition(v as Patient["condition"])}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="normal">Normal</SelectItem>
              <SelectItem value="monitor">Monitor</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="mt-3 flex justify-end">
        <Button size="sm" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
      </div>
    </Card>
  );
}
