import { createFileRoute, Outlet, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useT, LanguageSwitcher } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { HeartPulse, Users, LayoutDashboard, LogOut, Shield, Activity, MessageSquare, ClipboardList, Eye, EyeOff, UserCircle2 } from "lucide-react";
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
    { to: "/app/dashboard", label: t("nav.analytics"), Icon: LayoutDashboard, exact: false, show: role === "admin" },
    { to: "/app/productivity", label: "Productivity", Icon: Activity, exact: false, show: role === "admin" },
    { to: "/app/admin", label: t("nav.admin"), Icon: Shield, exact: false, show: role === "admin" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 w-60 bg-sidebar text-sidebar-foreground flex flex-col p-4 border-r border-sidebar-border">
        <Link to="/" className="flex items-center gap-2 font-display text-lg font-semibold mb-8 px-2">
          <HeartPulse className="h-5 w-5 text-accent" />
          MCJ
        </Link>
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
          <div className="px-3">
            <p className="text-xs text-sidebar-foreground/60 truncate">{user.email}</p>
            <p className="text-xs uppercase tracking-wide text-accent">{role}</p>
          </div>
          <div className="px-3"><LanguageSwitcher className="w-full" /></div>
          <Button variant="ghost" size="sm" className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground" onClick={() => { signOut(); navigate({ to: "/" }); }}>
            <LogOut className="h-4 w-4 mr-2" />
            {t("nav.signout")}
          </Button>
        </div>
      </aside>
      <main className="ml-60 p-8 max-w-6xl">
        <Outlet />
      </main>
    </div>
  );
}
