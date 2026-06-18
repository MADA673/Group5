import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/auth";
import { sendNotification } from "@/lib/notifications.functions";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Bell, Send, CalendarClock } from "lucide-react";

export const Route = createFileRoute("/app/notifications")({
  component: NotificationsAdminPage,
});

type Target = "nurse" | "patient" | "admin";

function NotificationsAdminPage() {
  const { role } = useAuth();
  const send = useServerFn(sendNotification);
  const [target, setTarget] = useState<Target>("nurse");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("");
  const [sending, setSending] = useState(false);

  if (role !== "admin" && role !== "nurse") {
    return <p className="text-muted-foreground">You don't have access to this page.</p>;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return toast.error("Title and message required");
    setSending(true);
    try {
      const res = await send({
        data: {
          targetRole: target,
          title: title.trim(),
          body: body.trim(),
          url: url.trim() || undefined,
          category: "broadcast",
        },
      });
      toast.success(`Sent to ${res.sent} user(s) — ${res.pushed} push delivered`);
      setTitle(""); setBody(""); setUrl("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to send");
    } finally {
      setSending(false);
    }
  }

  async function sendAncReminders() {
    setSending(true);
    try {
      const inAWeek = new Date();
      inAWeek.setDate(inAWeek.getDate() + 7);
      const { data: visits, error } = await supabase
        .from("antenatal_visits")
        .select("patient_id,scheduled_for,patients(full_name,user_id)")
        .gte("scheduled_for", new Date().toISOString().slice(0, 10))
        .lte("scheduled_for", inAWeek.toISOString().slice(0, 10));
      if (error) throw error;
      const patientUserIds = Array.from(
        new Set(
          (visits ?? [])
            .map((v: any) => v.patients?.user_id)
            .filter((id: string | null): id is string => !!id),
        ),
      );
      if (patientUserIds.length === 0) {
        toast.info("No patients with ANC visits in the next 7 days");
        return;
      }
      const res = await send({
        data: {
          targetUserIds: patientUserIds,
          title: "ANC visit reminder",
          body: "You have an antenatal visit scheduled this week. Please attend the clinic.",
          url: "/patient",
          category: "anc_reminder",
        },
      });
      toast.success(`Reminded ${res.sent} mother(s) — ${res.pushed} push delivered`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold text-primary flex items-center gap-2">
        <Bell className="h-6 w-6 text-accent" /> Notifications
      </h1>
      <p className="text-muted-foreground mt-1">
        Send announcements to staff or patients. Recipients with push enabled also get a device notification.
      </p>

      <Card className="mt-6 p-4">
        <form onSubmit={submit} className="space-y-3">
          <div className="grid sm:grid-cols-[200px_1fr] gap-3">
            <div>
              <Label>Send to</Label>
              <Select value={target} onValueChange={(v) => setTarget(v as Target)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="nurse">All nurses</SelectItem>
                  <SelectItem value="patient">All patients</SelectItem>
                  <SelectItem value="admin">All admins</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Staff meeting at 2pm" />
            </div>
          </div>
          <div>
            <Label>Message</Label>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="What do you want to say?" className="min-h-[100px]" />
          </div>
          <div>
            <Label>Link (optional)</Label>
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="e.g. /app/handover" />
          </div>
          <Button type="submit" disabled={sending}>
            <Send className="h-4 w-4 mr-2" /> {sending ? "Sending…" : "Send notification"}
          </Button>
        </form>
      </Card>

      <Card className="mt-6 p-4">
        <h2 className="font-display text-lg font-semibold text-primary flex items-center gap-2">
          <CalendarClock className="h-5 w-5 text-accent" /> Quick action: ANC reminders
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Notify every mother with a scheduled antenatal visit in the next 7 days.
        </p>
        <Button variant="outline" className="mt-3" onClick={sendAncReminders} disabled={sending}>
          Send ANC reminders now
        </Button>
      </Card>
    </div>
  );
}
