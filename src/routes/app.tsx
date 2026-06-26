import { createFileRoute, Outlet, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/lib/auth";
import { useT, LanguageSwitcher } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { signedAvatarUrl, uploadAvatar } from "@/lib/avatar";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { HeartPulse, Users, LayoutDashboard, LogOut, Shield, Activity, ClipboardList, UserCircle2, Bell, Camera } from "lucide-react";
import { NotificationBell } from "@/components/NotificationBell";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export const Route = createFileRoute("/app")({
  component: AppShell,
});

interface ProfileRow {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  bio: string | null;
  avatar_url: string | null;
}

function AppShell() {
  const { user, role, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { t } = useT();
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [avatarSrc, setAvatarSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
    if (!loading && user && role === "patient") navigate({ to: "/patient" });
  }, [user, role, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, email, phone, bio, avatar_url")
        .eq("id", user.id)
        .maybeSingle();
      if (data) {
        const row = data as unknown as ProfileRow;
        setProfile(row);
        setAvatarSrc(await signedAvatarUrl(row.avatar_url));
      }
    })();
  }, [user]);

  if (loading || !user) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">{t("common.loading")}</div>;
  }

  const nav = [
    { to: "/app", label: t("nav.overview"), Icon: LayoutDashboard, exact: true, show: true },
    { to: "/app/patients", label: t("nav.patients"), Icon: Users, exact: false, show: true },
    { to: "/app/handover", label: "Handover", Icon: ClipboardList, exact: false, show: role === "nurse" },
    { to: "/app/notifications", label: "Notifications", Icon: Bell, exact: false, show: role === "admin" || role === "nurse" },
    { to: "/app/dashboard", label: t("nav.analytics"), Icon: LayoutDashboard, exact: false, show: role === "admin" },
    { to: "/app/productivity", label: "Productivity", Icon: Activity, exact: false, show: role === "admin" },
    { to: "/app/admin", label: t("nav.admin"), Icon: Shield, exact: false, show: role === "admin" },
  ];

  const displayName = profile?.full_name?.trim() || user.email?.split("@")[0] || "Staff";
  const initials = (displayName || "?").slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 w-60 bg-sidebar text-sidebar-foreground flex flex-col p-4 border-r border-sidebar-border">
        <div className="flex items-center justify-between mb-6">
          <Link to="/" className="flex items-center gap-2 font-display text-lg font-semibold px-2">
            <HeartPulse className="h-5 w-5 text-accent" />
            MCJ
          </Link>
          <div className="flex items-center gap-1">
            <NotificationBell />
            <Button
              variant="ghost"
              size="sm"
              className="text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
              onClick={() => { signOut(); navigate({ to: "/" }); }}
              aria-label={t("nav.signout")}
              title={t("nav.signout")}
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <nav className="flex-1 space-y-1">
          {nav.filter((n) => n.show).map(({ to, label, Icon, exact }) => {
            const active = exact ? pathname === to : pathname.startsWith(to);
            return (
              <Link
                key={to}
                to={to}
                className={cn(
                  "flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors",
                  active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "hover:bg-sidebar-accent/50"
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-sidebar-border pt-4 mt-4 space-y-3">
          <ProfileDialog
            userId={user.id}
            email={user.email ?? ""}
            profile={profile}
            avatarSrc={avatarSrc}
            initials={initials}
            displayName={displayName}
            onSaved={(p, src) => { setProfile(p); setAvatarSrc(src); }}
          />
          <div className="px-1"><LanguageSwitcher className="w-full" /></div>
        </div>
      </aside>
      <main className="ml-60 p-8 max-w-6xl">
        <Outlet />
      </main>
    </div>
  );
}

function ProfileDialog({
  userId, email, profile, avatarSrc, initials, displayName, onSaved,
}: {
  userId: string;
  email: string;
  profile: ProfileRow | null;
  avatarSrc: string | null;
  initials: string;
  displayName: string;
  onSaved: (p: ProfileRow, src: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [currentAvatarPath, setCurrentAvatarPath] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFullName(profile?.full_name ?? "");
    setPhone(profile?.phone ?? "");
    setBio(profile?.bio ?? "");
    setCurrentAvatarPath(profile?.avatar_url ?? null);
    setPreviewSrc(avatarSrc);
  }, [open, profile, avatarSrc]);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const path = await uploadAvatar(userId, file);
      setCurrentAvatarPath(path);
      const url = URL.createObjectURL(file);
      setPreviewSrc(url);
      toast.success("Photo uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    const update = {
      full_name: fullName.trim(),
      phone: phone.trim() || null,
      bio: bio.trim() || null,
      avatar_url: currentAvatarPath,
      email,
    };
    const { error } = await supabase.from("profiles").update(update as never).eq("id", userId);
    setSaving(false);
    if (error) return toast.error(error.message);
    const newProfile: ProfileRow = { id: userId, ...update };
    const signed = await signedAvatarUrl(currentAvatarPath);
    onSaved(newProfile, signed);
    toast.success("Profile updated");
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="w-full flex items-center gap-3 px-2 py-2 rounded-md hover:bg-sidebar-accent/50 transition-colors text-left">
          <Avatar className="h-9 w-9">
            {avatarSrc && <AvatarImage src={avatarSrc} alt={displayName} />}
            <AvatarFallback className="bg-accent/20 text-accent text-xs font-semibold">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{displayName}</p>
            <p className="text-xs text-sidebar-foreground/60 truncate">Edit profile</p>
          </div>
          <UserCircle2 className="h-4 w-4 text-sidebar-foreground/60" />
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Your profile</DialogTitle></DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Avatar className="h-20 w-20">
                {previewSrc && <AvatarImage src={previewSrc} alt={displayName} />}
                <AvatarFallback className="bg-accent/20 text-accent text-lg font-semibold">{initials}</AvatarFallback>
              </Avatar>
              <label className="absolute -bottom-1 -right-1 inline-flex items-center justify-center h-7 w-7 rounded-full bg-primary text-primary-foreground cursor-pointer hover:opacity-90">
                <Camera className="h-3.5 w-3.5" />
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleFile} disabled={uploading} />
              </label>
            </div>
            <div className="text-xs text-muted-foreground">
              {uploading ? "Uploading…" : "JPG, PNG or WEBP. Max 2 MB."}
            </div>
          </div>
          <div>
            <Label>Full name</Label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          <div>
            <Label>Email</Label>
            <Input value={email} readOnly disabled />
            <p className="text-xs text-muted-foreground mt-1">Used for account recovery and push reminders.</p>
          </div>
          <div>
            <Label>Phone</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+265 ..." />
          </div>
          <div>
            <Label>About</Label>
            <Textarea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="A short bio shown to colleagues" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving || uploading}>{saving ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
