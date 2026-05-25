import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Search, ChevronRight, X } from "lucide-react";
import { z } from "zod";

export const Route = createFileRoute("/app/patients/")({
  component: PatientsList,
});

interface Patient {
  id: string; name: string; phone: string | null; village: string | null;
  district: string | null; trimester: number | null; dob: string | null; condition: string;
  next_visit_date?: string | null;
}

const patientSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  dob: z.string().optional().or(z.literal("")),
  village: z.string().trim().max(80).optional().or(z.literal("")),
  district: z.string().trim().max(80).optional().or(z.literal("")),
  trimester: z.string().optional(),
});

function PatientsList() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [q, setQ] = useState("");
  const [trimester, setTrimester] = useState<string>("all");
  const [risk, setRisk] = useState<string>("all");
  const [village, setVillage] = useState("");
  const [dueWindow, setDueWindow] = useState<string>("all");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", dob: "", village: "", district: "", trimester: "" });

  async function load() {
    // Fetch patients
    let query = supabase
      .from("patients")
      .select("id,name,phone,village,district,trimester,dob,condition")
      .order("created_at", { ascending: false })
      .limit(500);
    if (q.trim()) {
      const term = q.trim();
      query = query.or(`name.ilike.%${term}%,phone.ilike.%${term}%`);
    }
    if (trimester !== "all") query = query.eq("trimester", Number(trimester));
    if (risk === "high") query = query.neq("condition", "normal");
    if (risk === "normal") query = query.eq("condition", "normal");
    if (village.trim()) query = query.ilike("village", `%${village.trim()}%`);
    const { data, error } = await query;
    if (error) { toast.error(error.message); return; }
    let rows = (data ?? []) as Patient[];

    // Attach next due date per patient (latest ANC visit)
    if (rows.length > 0) {
      const ids = rows.map((r) => r.id);
      const { data: visits } = await supabase
        .from("antenatal_visits")
        .select("patient_id,next_visit_date,visit_date")
        .in("patient_id", ids)
        .order("visit_date", { ascending: false });
      const nextByPatient = new Map<string, string | null>();
      for (const v of visits ?? []) {
        if (!nextByPatient.has(v.patient_id)) nextByPatient.set(v.patient_id, v.next_visit_date);
      }
      rows = rows.map((r) => ({ ...r, next_visit_date: nextByPatient.get(r.id) ?? null }));
    }

    // Due-window filter (client side)
    if (dueWindow !== "all") {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const days = dueWindow === "overdue" ? -1 : Number(dueWindow);
      rows = rows.filter((r) => {
        if (!r.next_visit_date) return false;
        const d = new Date(r.next_visit_date);
        if (dueWindow === "overdue") return d < today;
        const max = new Date(today); max.setDate(max.getDate() + days);
        return d >= today && d <= max;
      });
    }
    setPatients(rows);
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [q, trimester, risk, village, dueWindow]);

  const activeFilters = useMemo(
    () => [trimester !== "all", risk !== "all", village.trim() !== "", dueWindow !== "all"].filter(Boolean).length,
    [trimester, risk, village, dueWindow],
  );

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const parsed = patientSchema.safeParse(form);
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    setSaving(true);
    const { data: auth } = await supabase.auth.getUser();
    const profile = await supabase.from("profiles").select("facility_id").eq("id", auth.user!.id).maybeSingle();
    const { error } = await supabase.from("patients").insert({
      name: form.name.trim(), phone: form.phone.trim() || null, dob: form.dob || null,
      village: form.village.trim() || null, district: form.district.trim() || null,
      trimester: form.trimester ? Number(form.trimester) : null,
      facility_id: profile.data?.facility_id ?? null, created_by: auth.user!.id,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Patient registered");
    setOpen(false);
    setForm({ name: "", phone: "", dob: "", village: "", district: "", trimester: "" });
    load();
  }

  function resetFilters() {
    setTrimester("all"); setRisk("all"); setVillage(""); setDueWindow("all");
  }

  return (
    <div>
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-primary">Patients</h1>
          <p className="text-muted-foreground mt-1">Search and filter the patient register.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" />Register patient</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Register a new patient</DialogTitle></DialogHeader>
            <form onSubmit={save} className="space-y-4">
              <div><Label>Full name *</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                <div><Label>Date of birth</Label><Input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Village</Label><Input value={form.village} onChange={(e) => setForm({ ...form, village: e.target.value })} /></div>
                <div><Label>District</Label><Input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} /></div>
              </div>
              <div>
                <Label>Trimester</Label>
                <Select value={form.trimester} onValueChange={(v) => setForm({ ...form, trimester: v })}>
                  <SelectTrigger><SelectValue placeholder="Select trimester" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">First</SelectItem>
                    <SelectItem value="2">Second</SelectItem>
                    <SelectItem value="3">Third</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" disabled={saving} className="w-full">{saving ? "Saving…" : "Save patient"}</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="mt-6 p-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by name or phone…" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label className="text-xs">Trimester</Label>
            <Select value={trimester} onValueChange={setTrimester}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All trimesters</SelectItem>
                <SelectItem value="1">First</SelectItem>
                <SelectItem value="2">Second</SelectItem>
                <SelectItem value="3">Third</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Risk</Label>
            <Select value={risk} onValueChange={setRisk}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All risk levels</SelectItem>
                <SelectItem value="high">High risk only</SelectItem>
                <SelectItem value="normal">Normal only</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Village</Label>
            <Input placeholder="e.g. Mzimba" value={village} onChange={(e) => setVillage(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Next ANC due</Label>
            <Select value={dueWindow} onValueChange={setDueWindow}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any time</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
                <SelectItem value="7">Next 7 days</SelectItem>
                <SelectItem value="14">Next 14 days</SelectItem>
                <SelectItem value="30">Next 30 days</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        {activeFilters > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{activeFilters} filter{activeFilters > 1 ? "s" : ""} active · {patients.length} result{patients.length === 1 ? "" : "s"}</span>
            <Button variant="ghost" size="sm" onClick={resetFilters}><X className="h-3 w-3 mr-1" />Clear</Button>
          </div>
        )}
      </Card>

      <Card className="mt-6 divide-y">
        {patients.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">No patients match these filters.</div>
        ) : (
          patients.map((p) => (
            <Link key={p.id} to="/app/patients/$id" params={{ id: p.id }} className="flex items-center justify-between p-4 hover:bg-muted/50 transition-colors">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-medium text-foreground">{p.name}</p>
                  {p.condition && p.condition !== "normal" && (
                    <Badge variant="destructive" className="text-xs capitalize">{p.condition}</Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {p.phone || "no phone"} · {p.village || "—"}, {p.district || "—"}
                  {p.trimester ? ` · T${p.trimester}` : ""}
                  {p.next_visit_date ? ` · next ${p.next_visit_date}` : ""}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          ))
        )}
      </Card>
    </div>
  );
}
