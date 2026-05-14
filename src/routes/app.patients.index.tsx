import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Search, ChevronRight } from "lucide-react";
import { z } from "zod";

export const Route = createFileRoute("/app/patients/")({
  component: PatientsList,
});

interface Patient {
  id: string;
  name: string;
  phone: string | null;
  village: string | null;
  district: string | null;
  trimester: number | null;
  dob: string | null;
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
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", dob: "", village: "", district: "", trimester: "" });

  async function load() {
    let query = supabase.from("patients").select("id,name,phone,village,district,trimester,dob").order("created_at", { ascending: false }).limit(200);
    if (q.trim()) {
      const term = q.trim();
      query = query.or(`name.ilike.%${term}%,phone.ilike.%${term}%`);
    }
    const { data, error } = await query;
    if (error) toast.error(error.message);
    else setPatients(data ?? []);
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [q]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const parsed = patientSchema.safeParse(form);
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    setSaving(true);
    const { data: auth } = await supabase.auth.getUser();
    const profile = await supabase.from("profiles").select("facility_id").eq("id", auth.user!.id).maybeSingle();
    const { error } = await supabase.from("patients").insert({
      name: form.name.trim(),
      phone: form.phone.trim() || null,
      dob: form.dob || null,
      village: form.village.trim() || null,
      district: form.district.trim() || null,
      trimester: form.trimester ? Number(form.trimester) : null,
      facility_id: profile.data?.facility_id ?? null,
      created_by: auth.user!.id,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Patient registered");
    setOpen(false);
    setForm({ name: "", phone: "", dob: "", village: "", district: "", trimester: "" });
    load();
  }

  return (
    <div>
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-primary">Patients</h1>
          <p className="text-muted-foreground mt-1">Search the register or add a new mother.</p>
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

      <div className="relative mt-6 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search by name or phone…" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <Card className="mt-6 divide-y">
        {patients.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">No patients yet.</div>
        ) : (
          patients.map((p) => (
            <Link key={p.id} to="/app/patients/$id" params={{ id: p.id }} className="flex items-center justify-between p-4 hover:bg-muted/50 transition-colors">
              <div>
                <p className="font-medium text-foreground">{p.name}</p>
                <p className="text-xs text-muted-foreground">
                  {p.phone || "no phone"} · {p.village || "—"}, {p.district || "—"}
                  {p.trimester ? ` · T${p.trimester}` : ""}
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
