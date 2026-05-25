import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { MessageSquare, Send, Phone } from "lucide-react";
import { sendSms } from "@/lib/sms";

export const Route = createFileRoute("/app/bulk-sms")({
  component: BulkSmsPage,
});

interface DueRow { id: string; name: string; phone: string | null; next_visit_date: string; village: string | null }

function BulkSmsPage() {
  const [rows, setRows] = useState<DueRow[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState(
    "Reminder from your health facility: your ANC visit is due this week. Please come to the clinic. Thank you.",
  );
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const end = new Date(today); end.setDate(end.getDate() + 7);
      const todayIso = today.toISOString().slice(0, 10);
      const endIso = end.toISOString().slice(0, 10);
      const { data, error } = await supabase
        .from("antenatal_visits")
        .select("patient_id,next_visit_date,patients!inner(id,name,phone,village)")
        .gte("next_visit_date", todayIso)
        .lte("next_visit_date", endIso)
        .order("next_visit_date", { ascending: true });
      if (error) { toast.error(error.message); setLoading(false); return; }
      const seen = new Set<string>();
      const list: DueRow[] = [];
      for (const v of (data ?? []) as any[]) {
        if (seen.has(v.patient_id)) continue;
        seen.add(v.patient_id);
        list.push({
          id: v.patients.id, name: v.patients.name,
          phone: v.patients.phone, village: v.patients.village,
          next_visit_date: v.next_visit_date,
        });
      }
      setRows(list);
      setSelected(new Set(list.filter((r) => r.phone).map((r) => r.id)));
      setLoading(false);
    })();
  }, []);

  function toggle(id: string) {
    const s = new Set(selected);
    s.has(id) ? s.delete(id) : s.add(id);
    setSelected(s);
  }
  function toggleAll() {
    const all = rows.filter((r) => r.phone).map((r) => r.id);
    setSelected(selected.size === all.length ? new Set() : new Set(all));
  }

  async function sendAll() {
    const chosen = rows.filter((r) => selected.has(r.id) && r.phone);
    if (chosen.length === 0) return toast.error("Select at least one mother with a phone number");
    if (!message.trim()) return toast.error("Message cannot be empty");
    setSending(true);
    for (const r of chosen) sendSms(r.phone, message.trim());
    setSending(false);
    toast.success(`Queued ${chosen.length} SMS message${chosen.length === 1 ? "" : "s"}`);
  }

  function openSmsApp() {
    const chosen = rows.filter((r) => selected.has(r.id) && r.phone);
    if (chosen.length === 0) return toast.error("Select at least one recipient");
    const numbers = chosen.map((r) => r.phone).join(",");
    window.location.href = `sms:${numbers}?body=${encodeURIComponent(message.trim())}`;
  }

  const eligible = rows.filter((r) => r.phone).length;

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold text-primary flex items-center gap-2">
        <MessageSquare className="h-6 w-6 text-accent" /> Bulk SMS reminders
      </h1>
      <p className="text-muted-foreground mt-1">Message every mother with an ANC visit due in the next 7 days.</p>

      <Card className="mt-6 p-4">
        <label className="text-sm font-medium text-foreground">Message</label>
        <Textarea
          className="mt-2 min-h-[100px]"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={320}
        />
        <p className="text-xs text-muted-foreground mt-1">{message.length}/320 characters</p>
        <div className="flex flex-wrap items-center gap-2 mt-4">
          <Button onClick={sendAll} disabled={sending || selected.size === 0}>
            <Send className="h-4 w-4 mr-1" /> Send to {selected.size} recipient{selected.size === 1 ? "" : "s"}
          </Button>
          <Button variant="outline" onClick={openSmsApp} disabled={selected.size === 0}>
            <Phone className="h-4 w-4 mr-1" /> Open in phone SMS app
          </Button>
        </div>
      </Card>

      <Card className="mt-6">
        <div className="flex items-center justify-between p-4 border-b">
          <div>
            <p className="font-medium text-foreground">{loading ? "Loading…" : `${rows.length} mothers due this week`}</p>
            <p className="text-xs text-muted-foreground">{eligible} with phone numbers</p>
          </div>
          {eligible > 0 && (
            <Button size="sm" variant="ghost" onClick={toggleAll}>
              {selected.size === eligible ? "Unselect all" : "Select all"}
            </Button>
          )}
        </div>
        {rows.length === 0 && !loading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">No ANC visits due in the next 7 days.</div>
        ) : (
          <div className="divide-y">
            {rows.map((r) => {
              const noPhone = !r.phone;
              return (
                <label key={r.id} className={`flex items-center gap-3 p-4 ${noPhone ? "opacity-60" : "cursor-pointer hover:bg-muted/50"}`}>
                  <Checkbox checked={selected.has(r.id)} disabled={noPhone} onCheckedChange={() => toggle(r.id)} />
                  <div className="flex-1">
                    <p className="font-medium text-foreground">{r.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.phone ?? "no phone on file"}{r.village ? ` · ${r.village}` : ""}
                    </p>
                  </div>
                  <Badge variant="secondary">{r.next_visit_date}</Badge>
                </label>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
