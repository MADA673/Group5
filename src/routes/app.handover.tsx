import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { sendNotification } from "@/lib/notifications.functions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ClipboardList, Trash2 } from "lucide-react";
import { format } from "date-fns";

export const Route = createFileRoute("/app/handover")({
  component: HandoverPage,
});

interface Note {
  id: string; author_id: string; shift: string; summary: string;
  patients_on_watch: string | null; pending_tasks: string | null; created_at: string;
  author_name?: string;
}

function HandoverPage() {
  const { user, role } = useAuth();
  const notify = useServerFn(sendNotification);
  const [notes, setNotes] = useState<Note[]>([]);
  const [shift, setShift] = useState("day");
  const [summary, setSummary] = useState("");
  const [watch, setWatch] = useState("");
  const [tasks, setTasks] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    const { data, error } = await supabase
      .from("handover_notes")
      .select("id,author_id,shift,summary,patients_on_watch,pending_tasks,created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) { toast.error(error.message); return; }
    const rows = (data ?? []) as Note[];
    const ids = Array.from(new Set(rows.map((r) => r.author_id)));
    if (ids.length > 0) {
      const { data: profiles } = await supabase.from("profiles").select("id,full_name").in("id", ids);
      const map = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));
      rows.forEach((r) => { r.author_name = map.get(r.author_id) ?? ""; });
    }
    setNotes(rows);
  }
  useEffect(() => { if (role === "nurse") load(); }, [role]);

  if (role && role !== "nurse") {
    return (
      <div>
        <h1 className="font-display text-3xl font-semibold text-primary flex items-center gap-2">
          <ClipboardList className="h-6 w-6 text-accent" /> Shift handover notes
        </h1>
        <p className="text-muted-foreground mt-4">
          Handover notes are for nurses only. Please check back with the nursing team.
        </p>
      </div>
    );
  }


  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!summary.trim()) return toast.error("Shift summary cannot be empty");
    setSaving(true);
    const { error } = await supabase.from("handover_notes").insert({
      author_id: user!.id,
      shift,
      summary: summary.trim(),
      patients_on_watch: watch.trim() || null,
      pending_tasks: tasks.trim() || null,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Handover note saved");
    // Fan-out notification to all nurses (best-effort).
    notify({
      data: {
        targetRole: "nurse",
        title: `New ${shift} shift handover`,
        body: summary.trim().slice(0, 140),
        url: "/app/handover",
        category: "handover",
      },
    }).catch(() => {});
    setSummary(""); setWatch(""); setTasks("");
    load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this handover note?")) return;
    const { error } = await supabase.from("handover_notes").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Deleted");
    load();
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold text-primary flex items-center gap-2">
        <ClipboardList className="h-6 w-6 text-accent" /> Shift handover notes
      </h1>
      <p className="text-muted-foreground mt-1">Leave a summary for the next shift — patients to watch and tasks pending.</p>

      <Card className="mt-6 p-4">
        <form onSubmit={submit} className="space-y-4">
          <div className="grid sm:grid-cols-[160px_1fr] gap-3">
            <div>
              <Label>Shift</Label>
              <Select value={shift} onValueChange={setShift}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="day">Day</SelectItem>
                  <SelectItem value="night">Night</SelectItem>
                  <SelectItem value="weekend">Weekend</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Shift summary *</Label>
              <Textarea required value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="What happened during this shift?" className="min-h-[80px]" />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Patients to watch</Label>
              <Textarea value={watch} onChange={(e) => setWatch(e.target.value)} placeholder="e.g. Mary Banda — pre-eclampsia, monitor BP" />
            </div>
            <div>
              <Label>Pending tasks</Label>
              <Textarea value={tasks} onChange={(e) => setTasks(e.target.value)} placeholder="e.g. Order more iron tablets, follow up referral #12" />
            </div>
          </div>
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save handover note"}</Button>
        </form>
      </Card>

      <h2 className="font-display text-xl font-semibold text-primary mt-10">Recent handovers</h2>
      <div className="space-y-3 mt-3">
        {notes.length === 0 ? (
          <p className="text-sm text-muted-foreground">No handover notes yet.</p>
        ) : notes.map((n) => (
          <Card key={n.id} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="secondary" className="capitalize">{n.shift}</Badge>
                <span className="text-sm font-medium text-foreground">{n.author_name || "Staff"}</span>
                <span className="text-xs text-muted-foreground">{format(new Date(n.created_at), "PPp")}</span>
              </div>
              {n.author_id === user?.id && (
                <Button variant="ghost" size="icon" onClick={() => remove(n.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              )}
            </div>
            <p className="text-sm text-foreground whitespace-pre-wrap mt-2">{n.summary}</p>
            {n.patients_on_watch && (
              <div className="mt-3">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Watch</p>
                <p className="text-sm text-foreground whitespace-pre-wrap">{n.patients_on_watch}</p>
              </div>
            )}
            {n.pending_tasks && (
              <div className="mt-3">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Pending</p>
                <p className="text-sm text-foreground whitespace-pre-wrap">{n.pending_tasks}</p>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
