import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus } from "lucide-react";
import { toast } from "sonner";

export interface LabResult {
  id: string;
  test_date: string;
  hemoglobin: number | null;
  hiv_status: "negative" | "positive" | "unknown" | null;
  syphilis_status: "negative" | "positive" | "unknown" | null;
  malaria_status: "negative" | "positive" | "unknown" | null;
  urine_protein: string | null;
  urine_glucose: string | null;
  blood_group: string | null;
  rhesus: "positive" | "negative" | null;
  notes: string | null;
}

const TRISTATE = ["negative", "positive", "unknown"] as const;
const URINE = ["negative", "trace", "+", "++", "+++"] as const;

function tone(v: string | null) {
  if (v === "positive" || v === "+++" || v === "++") return "destructive" as const;
  if (v === "+" || v === "trace") return "secondary" as const;
  return "outline" as const;
}

export function LabResultForm({ patientId, onSaved }: { patientId: string; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const empty = {
    test_date: new Date().toISOString().slice(0, 10),
    hemoglobin: "",
    hiv_status: "",
    syphilis_status: "",
    malaria_status: "",
    urine_protein: "",
    urine_glucose: "",
    blood_group: "",
    rhesus: "",
    notes: "",
  };
  const [f, setF] = useState(empty);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await supabase.from("lab_results").insert({
      patient_id: patientId,
      recorded_by: auth.user!.id,
      test_date: f.test_date,
      hemoglobin: f.hemoglobin ? Number(f.hemoglobin) : null,
      hiv_status: f.hiv_status || null,
      syphilis_status: f.syphilis_status || null,
      malaria_status: f.malaria_status || null,
      urine_protein: f.urine_protein || null,
      urine_glucose: f.urine_glucose || null,
      blood_group: f.blood_group || null,
      rhesus: f.rhesus || null,
      notes: f.notes || null,
    });
    if (error) return toast.error(error.message);
    toast.success("Lab results saved");
    setOpen(false);
    setF(empty);
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm"><Plus className="h-4 w-4 mr-2" />Record lab results</Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader><DialogTitle>Record lab results</DialogTitle></DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Test date</Label>
              <Input type="date" required value={f.test_date} onChange={(e) => setF({ ...f, test_date: e.target.value })} />
            </div>
            <div>
              <Label>Hemoglobin (g/dL)</Label>
              <Input type="number" step="0.1" min="0" max="25" value={f.hemoglobin} onChange={(e) => setF({ ...f, hemoglobin: e.target.value })} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {(["hiv_status", "syphilis_status", "malaria_status"] as const).map((k) => (
              <div key={k}>
                <Label className="capitalize">{k.replace("_status", "")}</Label>
                <Select value={f[k]} onValueChange={(v) => setF({ ...f, [k]: v })}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    {TRISTATE.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {(["urine_protein", "urine_glucose"] as const).map((k) => (
              <div key={k}>
                <Label className="capitalize">{k.replace("_", " ")}</Label>
                <Select value={f[k]} onValueChange={(v) => setF({ ...f, [k]: v })}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    {URINE.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Blood group</Label>
              <Select value={f.blood_group} onValueChange={(v) => setF({ ...f, blood_group: v })}>
                <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  {["A", "B", "AB", "O"].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Rhesus</Label>
              <Select value={f.rhesus} onValueChange={(v) => setF({ ...f, rhesus: v })}>
                <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="positive">Positive</SelectItem>
                  <SelectItem value="negative">Negative</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label>Notes</Label>
            <Textarea value={f.notes} maxLength={1000} onChange={(e) => setF({ ...f, notes: e.target.value })} />
          </div>

          <Button type="submit" className="w-full">Save lab results</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function LabResultCard({ r }: { r: LabResult }) {
  const lowHb = r.hemoglobin != null && r.hemoglobin < 11;
  return (
    <Card className="p-4 text-sm space-y-2">
      <div className="flex justify-between items-center">
        <strong>{r.test_date}</strong>
        {r.blood_group && (
          <span className="text-xs text-muted-foreground">
            {r.blood_group}{r.rhesus === "positive" ? "+" : r.rhesus === "negative" ? "−" : ""}
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {r.hemoglobin != null && (
          <Badge variant={lowHb ? "destructive" : "outline"}>Hb {r.hemoglobin} g/dL</Badge>
        )}
        {r.hiv_status && <Badge variant={tone(r.hiv_status)}>HIV: {r.hiv_status}</Badge>}
        {r.syphilis_status && <Badge variant={tone(r.syphilis_status)}>Syphilis: {r.syphilis_status}</Badge>}
        {r.malaria_status && <Badge variant={tone(r.malaria_status)}>Malaria: {r.malaria_status}</Badge>}
        {r.urine_protein && <Badge variant={tone(r.urine_protein)}>Urine protein: {r.urine_protein}</Badge>}
        {r.urine_glucose && <Badge variant={tone(r.urine_glucose)}>Urine glucose: {r.urine_glucose}</Badge>}
      </div>
      {r.notes && <p className="text-muted-foreground">{r.notes}</p>}
    </Card>
  );
}
