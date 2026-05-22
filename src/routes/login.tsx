import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, type AppRole } from "@/lib/auth";
import { toast } from "sonner";
import { HeartPulse, Stethoscope, Baby } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { LanguageSwitcher } from "@/lib/i18n";

export const Route = createFileRoute("/login")({
  component: Login,
});

function Login() {
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [audience, setAudience] = useState<"staff" | "patient">("staff");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");

  async function routeByRole() {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", auth.user.id)
      .order("role")
      .limit(1)
      .maybeSingle();
    const role = (data?.role as AppRole) ?? "nurse";
    navigate({ to: role === "patient" ? "/patient" : "/app" });
  }

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      toast.success("Welcome back");
      await routeByRole();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 6) return toast.error("Password must be at least 6 characters");
    setLoading(true);
    try {
      await signUp(email.trim(), password, fullName.trim(), audience === "patient" ? "patient" : "nurse");
      toast.success("Account created. You can sign in now.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign up failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid md:grid-cols-2">
      <div className="hidden md:flex flex-col justify-between p-12 text-primary-foreground" style={{ background: "var(--gradient-hero)" }}>
        <Link to="/" className="flex items-center gap-2 font-display text-lg font-semibold">
          <HeartPulse className="h-5 w-5 text-accent" />
          Mother Care Journey
        </Link>
        <div>
          <h1 className="font-display text-4xl font-semibold leading-tight">Every mother counts. Every visit recorded.</h1>
          <p className="mt-4 text-primary-foreground/70 max-w-md">Sign in to follow your pregnancy or to manage your facility's records.</p>
        </div>
        <p className="text-xs text-primary-foreground/50">© Mother Care Journey · Malawi</p>
      </div>

      <div className="flex items-center justify-center p-6 md:p-12 bg-background">
        <div className="w-full max-w-sm">
          <div className="flex items-center justify-between mb-1">
            <h2 className="font-display text-2xl font-semibold text-primary">Welcome</h2>
            <LanguageSwitcher />
          </div>
          <p className="text-sm text-muted-foreground mb-6">Choose how you'll use MCJ.</p>

          <div className="grid grid-cols-2 gap-2 mb-6">
            <button
              type="button"
              onClick={() => setAudience("staff")}
              className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors ${audience === "staff" ? "border-primary bg-primary/5 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}
            >
              <Stethoscope className="h-4 w-4" /> Health worker
            </button>
            <button
              type="button"
              onClick={() => setAudience("patient")}
              className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors ${audience === "patient" ? "border-primary bg-primary/5 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}
            >
              <Baby className="h-4 w-4" /> Expectant mother
            </button>
          </div>

          {audience === "patient" ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Signing in..." : "Sign in"}
              </Button>
              <p className="text-xs text-muted-foreground">
                Mothers' accounts are created by the nurse at the facility. Ask your nurse for your email and password.
              </p>
            </form>
          ) : (
            <Tabs defaultValue="signin">
              <TabsList className="grid w-full grid-cols-2 mb-6">
                <TabsTrigger value="signin">Sign in</TabsTrigger>
                <TabsTrigger value="signup">Create account</TabsTrigger>
              </TabsList>

              <TabsContent value="signin">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="password">Password</Label>
                    <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Signing in..." : "Sign in"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signup">
                <form onSubmit={handleSignup} className="space-y-4">
                  <div>
                    <Label htmlFor="fullName">Full name</Label>
                    <Input id="fullName" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="email2">Email</Label>
                    <Input id="email2" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="password2">Password</Label>
                    <Input id="password2" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Creating..." : "Create health worker account"}
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    Health worker accounts default to <strong>nurse</strong>. An admin can promote you later.
                  </p>
                </form>
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>
    </div>
  );
}
