import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import {
  listStaff,
  createStaffAccount,
  setStaffRole,
  setStaffActive,
  resetStaffPassword,
} from "@/lib/staff-accounts.functions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, KeyRound, ShieldOff, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/app/admin")({
  component: AdminPage,
});

type StaffRole = "nurse" | "doctor" | "admin";
interface StaffRow {
  id: string;
  email: string;
  fullName: string;
  roles: StaffRole[];
  disabled: boolean;
}

function AdminPage() {
  const { role, loading, user } = useAuth();
  const navigate = useNavigate();
  const { t } = useT();
  const list = useServerFn(listStaff);
  const create = useServerFn(createStaffAccount);
  const setRole = useServerFn(setStaffRole);
  const setActive = useServerFn(setStaffActive);
  const resetPw = useServerFn(resetStaffPassword);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && role && role !== "admin") navigate({ to: "/app" });
  }, [role, loading, navigate]);

  async function refresh() {
    try {
      const res = await list();
      setStaff(res.staff as StaffRow[]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load staff");
    }
  }

  useEffect(() => {
    if (role === "admin") refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  if (loading || role !== "admin") {
    return <div className="text-muted-foreground">{t("common.loading")}</div>;
  }

  async function onCreate(data: { email: string; password: string; fullName: string; role: StaffRole }) {
    setBusy(true);
    try {
      await create({ data });
      toast.success("Account created");
      await refresh();
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function onChangeRole(id: string, r: StaffRole) {
    try {
      await setRole({ data: { userId: id, role: r } });
      toast.success("Role updated");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    }
  }

  async function onToggleActive(row: StaffRow) {
    try {
      await setActive({ data: { userId: row.id, active: row.disabled } });
      toast.success(row.disabled ? "Reactivated" : "Deactivated");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    }
  }

  async function onResetPassword(row: StaffRow) {
    const pw = window.prompt(`New password for ${row.email}`, "");
    if (!pw || pw.length < 6) return;
    try {
      await resetPw({ data: { userId: row.id, password: pw } });
      toast.success("Password reset");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    }
  }

  return (
    <div>
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold text-primary">{t("admin.title")}</h1>
          <p className="text-muted-foreground mt-1">{t("admin.subtitle")}</p>
        </div>
        <NewStaffDialog onCreate={onCreate} busy={busy} />
      </div>

      <Card className="mt-8 divide-y">
        {staff.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No staff yet.</p>
        ) : (
          staff.map((s) => {
            const primaryRole = (s.roles.find((r) => r === "admin") ?? s.roles[0] ?? "nurse") as StaffRole;
            const isSelf = s.id === user?.id;
            return (
              <div key={s.id} className="p-4 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[200px]">
                  <p className="font-medium text-foreground">{s.fullName || "(no name)"}</p>
                  <p className="text-xs text-muted-foreground">{s.email}</p>
                </div>
                <Select value={primaryRole} onValueChange={(v) => onChangeRole(s.id, v as StaffRole)}>
                  <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="nurse">Nurse</SelectItem>
                    <SelectItem value="doctor">Doctor</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
                {s.disabled ? (
                  <Badge variant="destructive">Disabled</Badge>
                ) : (
                  <Badge variant="secondary">{t("admin.active")}</Badge>
                )}
                <Button variant="ghost" size="sm" onClick={() => onResetPassword(s)}>
                  <KeyRound className="h-4 w-4 mr-1" /> {t("admin.resetPassword")}
                </Button>
                <Button
                  variant={s.disabled ? "secondary" : "outline"}
                  size="sm"
                  disabled={isSelf}
                  onClick={() => onToggleActive(s)}
                >
                  {s.disabled ? <ShieldCheck className="h-4 w-4 mr-1" /> : <ShieldOff className="h-4 w-4 mr-1" />}
                  {s.disabled ? t("admin.reactivate") : t("admin.deactivate")}
                </Button>
              </div>
            );
          })
        )}
      </Card>
    </div>
  );
}

function NewStaffDialog({
  onCreate,
  busy,
}: {
  onCreate: (d: { email: string; password: string; fullName: string; role: StaffRole }) => Promise<boolean>;
  busy: boolean;
}) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<StaffRole>("nurse");

  async function submit(e: FormEvent) {
    e.preventDefault();
    const ok = await onCreate({ email: email.trim(), password, fullName: fullName.trim(), role });
    if (ok) {
      setOpen(false);
      setEmail(""); setPassword(""); setFullName(""); setRole("nurse");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="h-4 w-4 mr-1" /> {t("admin.newStaff")}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("admin.newStaff")}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label>{t("admin.fullName")}</Label>
            <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div>
            <Label>{t("login.email")}</Label>
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <Label>{t("login.password")}</Label>
            <Input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div>
            <Label>{t("admin.role")}</Label>
            <Select value={role} onValueChange={(v) => setRole(v as StaffRole)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="nurse">Nurse</SelectItem>
                <SelectItem value="doctor">Doctor</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={busy}>{t("common.create")}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
