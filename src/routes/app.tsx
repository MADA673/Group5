import { createFileRoute, Outlet, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useT, LanguageSwitcher } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { HeartPulse, Users, LayoutDashboard, LogOut, Shield, Activity, MessageSquare, ClipboardList, Eye, EyeOff, UserCircle2, Bell } from "lucide-react";
import { NotificationBell } from "@/components/NotificationBell";
import { cn } from "@/lib/utils";

function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  if (!domain) return "•••";
  const visible = local.slice(0, 1);
  return `${visible}${"•".repeat(Math.max(local.length - 1, 2))}@${domain}`;
}

export const Route = createFileRoute("/app")({
  component: AppShell,
});

function AppShell() {
  const { user, role, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { t } = useT();
  const [revealDetails, setRevealDetails] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
    if (!loading && user && role === "patient") navigate({ to: "/patient" });
  }, [user, role, loading, navigate]);

  if (loading || !user) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">{t("common.loading")}</div>;
  }

  const nav = [
    { to: "/app", label: t("nav.overview"), Icon: LayoutDashboard, exact: true, show: true },
    { to: "/app/patients", label: t("nav.patients"), Icon: Users, exact: false, show: true },
    { to: "/app/bulk-sms", label: "Bulk SMS", Icon: MessageSquare, exact: false, show: true },
    { to: "/app/handover", label: "Handover", Icon: ClipboardList, exact: false, show: true },
    { to: "/app/notifications", label: "Notifications", Icon: Bell, exact: false, show: role === "admin" || role === "nurse" },
    { to: "/app/dashboard", label: t("nav.analytics"), Icon: LayoutDashboard, exact: false, show: role === "admin" },
    { to: "/app/productivity", label: "Productivity", Icon: Activity, exact: false, show: role === "admin" },
    { to: "/app/admin", label: t("nav.admin"), Icon: Shield, exact: false, show: role === "admin" },
  ];

  const initials = (user.email ?? "?").slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 w-60 bg-sidebar text-sidebar-foreground flex flex-col p-4 border-r border-sidebar-border">
        <div className="flex items-center justify-between mb-6">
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
          <Popover>
            <PopoverTrigger asChild>
              <button className="w-full flex items-center gap-3 px-2 py-2 rounded-md hover:bg-sidebar-accent/50 transition-colors text-left">
                <Avatar className="h-9 w-9">
                  <AvatarFallback className="bg-accent/20 text-accent text-xs font-semibold">{initials}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">Profile</p>
                  <p className="text-xs text-sidebar-foreground/60 truncate">View account</p>
                </div>
                <UserCircle2 className="h-4 w-4 text-sidebar-foreground/60" />
              </button>
            </PopoverTrigger>
            <PopoverContent side="top" align="start" className="w-64">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10">
                    <AvatarFallback className="bg-accent/20 text-accent text-sm font-semibold">{initials}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">Signed in</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {revealDetails ? user.email : maskEmail(user.email ?? "")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Role</span>
                  <span className="uppercase tracking-wide font-medium">
                    {revealDetails ? role : "•••••"}
                  </span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => setRevealDetails((v) => !v)}
                >
                  {revealDetails ? (
                    <><EyeOff className="h-4 w-4 mr-2" />Hide details</>
                  ) : (
                    <><Eye className="h-4 w-4 mr-2" />Show details</>
                  )}
                </Button>
              </div>
            </PopoverContent>
          </Popover>
          <div className="px-1"><LanguageSwitcher className="w-full" /></div>
        </div>
      </aside>
      <main className="ml-60 p-8 max-w-6xl">
        <Outlet />
      </main>
    </div>
  );
}
