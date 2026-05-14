import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { HeartPulse, Stethoscope, BarChart3, ShieldCheck, Bell, FileText } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <header className="border-b bg-background/80 backdrop-blur sticky top-0 z-40">
        <div className="mx-auto max-w-6xl px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-display text-lg font-semibold text-primary">
            <HeartPulse className="h-5 w-5 text-accent" />
            Mother Care Journey
          </Link>
          <nav className="flex items-center gap-2">
            <a href="#features" className="hidden sm:inline text-sm text-muted-foreground hover:text-foreground px-3 py-2">Features</a>
            <a href="#how" className="hidden sm:inline text-sm text-muted-foreground hover:text-foreground px-3 py-2">How it works</a>
            <Link to="/login"><Button variant="outline" size="sm">Sign in</Button></Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden" style={{ background: "var(--gradient-hero)" }}>
        <div className="mx-auto max-w-6xl px-6 py-24 md:py-32 text-primary-foreground">
          <p className="text-sm uppercase tracking-widest text-accent-foreground/80 mb-4">For health facilities in Malawi</p>
          <h1 className="font-display text-5xl md:text-7xl font-semibold leading-[1.05] max-w-3xl">
            A complete maternal record, from first visit to postnatal care.
          </h1>
          <p className="mt-6 text-lg md:text-xl text-primary-foreground/80 max-w-2xl">
            Mother Care Journey gives nurses, midwives and clinicians one secure place to track every patient — antenatal visits, deliveries, postnatal follow-up and referrals.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link to="/login">
              <Button size="lg" className="bg-background text-primary hover:bg-background/90">
                Sign in to your facility
              </Button>
            </Link>
            <a href="#features">
              <Button size="lg" variant="outline" className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10">
                See features
              </Button>
            </a>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl px-6 py-24">
        <h2 className="font-display text-3xl md:text-4xl font-semibold text-primary mb-3">Built for the maternal pathway</h2>
        <p className="text-muted-foreground max-w-2xl">Every record a midwife needs in a single profile, with reminders that reach mothers by SMS.</p>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {[
            { Icon: FileText, title: "Patient register", body: "Capture demographics, trimester and history at first contact." },
            { Icon: Stethoscope, title: "Clinical visits", body: "ANC, delivery and postnatal forms with vitals and medications." },
            { Icon: HeartPulse, title: "Referrals", body: "Refer between facilities with reason and status tracking." },
            { Icon: Bell, title: "Automated reminders", body: "Daily SMS to mothers who miss their next appointment." },
            { Icon: BarChart3, title: "Facility analytics", body: "Live counts of patients, ANC visits and high-risk mothers." },
            { Icon: ShieldCheck, title: "Audit trail", body: "Every record change is logged against the staff member." },
          ].map(({ Icon, title, body }) => (
            <div key={title} className="rounded-xl border bg-card p-6 shadow-[var(--shadow-card)]">
              <Icon className="h-6 w-6 text-accent mb-4" />
              <h3 className="font-display text-xl font-semibold text-primary mb-2">{title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="bg-secondary/40 border-y">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <h2 className="font-display text-3xl md:text-4xl font-semibold text-primary mb-12">How it works</h2>
          <ol className="grid gap-8 md:grid-cols-3">
            {[
              ["01", "Register the mother", "Nurse opens a new record at the first ANC visit — name, phone, village, trimester."],
              ["02", "Record every visit", "Vitals, lab results and medications are saved against her profile and the next visit is scheduled."],
              ["03", "Stay in touch", "Mothers receive an SMS reminder. Missed visits trigger an automatic follow-up the next morning."],
            ].map(([num, t, b]) => (
              <li key={num}>
                <div className="font-display text-5xl text-accent/40">{num}</div>
                <h3 className="font-display text-xl font-semibold text-primary mt-2">{t}</h3>
                <p className="text-sm text-muted-foreground mt-2">{b}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-6 py-24 text-center">
        <h2 className="font-display text-3xl md:text-5xl font-semibold text-primary">Ready to get started?</h2>
        <p className="text-muted-foreground mt-4 max-w-xl mx-auto">
          If your facility has been onboarded, sign in with the credentials provided by your administrator.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link to="/login"><Button size="lg">Sign in</Button></Link>
        </div>
        <p className="mt-12 text-xs text-muted-foreground">
          Need help? Contact your district health office.
        </p>
      </section>

      <footer className="border-t py-8">
        <div className="mx-auto max-w-6xl px-6 text-xs text-muted-foreground flex justify-between">
          <span>© Mother Care Journey</span>
          <span>Malawi · MVP</span>
        </div>
      </footer>
    </div>
  );
}
