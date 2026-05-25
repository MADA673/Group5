import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/auth";
import { getStaffProductivity } from "@/lib/productivity.functions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Activity } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/productivity")({
  component: ProductivityPage,
});

type Row = { id: string; name: string; role: string; patients: number; anc: number; postnatal: number; labs: number; deliveries: number; referrals: number; total: number };

function ProductivityPage() {
  const { role, loading } = useAuth();
  const navigate = useNavigate();
  const fetchData = useServerFn(getStaffProductivity);
  const [days, setDays] = useState(30);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && role !== "admin") navigate({ to: "/app" });
  }, [role, loading, navigate]);

  async function load(d: number) {
    setBusy(true);
    try {
      const res = await fetchData({ data: { days: d } });
      setRows(res.rows as Row[]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { if (role === "admin") load(days); /* eslint-disable-next-line */ }, [role, days]);

  if (role !== "admin") return null;

  const totals = rows.reduce(
    (a, r) => ({
      patients: a.patients + r.patients, anc: a.anc + r.anc, postnatal: a.postnatal + r.postnatal,
      labs: a.labs + r.labs, deliveries: a.deliveries + r.deliveries, referrals: a.referrals + r.referrals,
      total: a.total + r.total,
    }),
    { patients: 0, anc: 0, postnatal: 0, labs: 0, deliveries: 0, referrals: 0, total: 0 },
  );

  return (
    <div>
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display text-3xl font-semibold text-primary flex items-center gap-2">
            <Activity className="h-6 w-6 text-accent" /> Staff productivity
          </h1>
          <p className="text-muted-foreground mt-1">Activity volume per staff member over the selected window.</p>
        </div>
        <div className="flex gap-2">
          {[7, 30, 90].map((d) => (
            <Button key={d} variant={days === d ? "default" : "outline"} size="sm" onClick={() => setDays(d)}>
              Last {d}d
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6 mt-6">
        <SumCard label="Patients" value={totals.patients} />
        <SumCard label="ANC visits" value={totals.anc} />
        <SumCard label="Postnatal" value={totals.postnatal} />
        <SumCard label="Lab results" value={totals.labs} />
        <SumCard label="Deliveries" value={totals.deliveries} />
        <SumCard label="Referrals" value={totals.referrals} />
      </div>

      <Card className="mt-6 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Staff</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="text-right">Patients</TableHead>
              <TableHead className="text-right">ANC</TableHead>
              <TableHead className="text-right">Postnatal</TableHead>
              <TableHead className="text-right">Labs</TableHead>
              <TableHead className="text-right">Deliveries</TableHead>
              <TableHead className="text-right">Referrals</TableHead>
              <TableHead className="text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                {busy ? "Loading…" : "No activity in this window."}
              </TableCell></TableRow>
            ) : rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.name}</TableCell>
                <TableCell><Badge variant="secondary" className="capitalize">{r.role}</Badge></TableCell>
                <TableCell className="text-right">{r.patients}</TableCell>
                <TableCell className="text-right">{r.anc}</TableCell>
                <TableCell className="text-right">{r.postnatal}</TableCell>
                <TableCell className="text-right">{r.labs}</TableCell>
                <TableCell className="text-right">{r.deliveries}</TableCell>
                <TableCell className="text-right">{r.referrals}</TableCell>
                <TableCell className="text-right font-semibold text-primary">{r.total}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

function SumCard({ label, value }: { label: string; value: number }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold text-primary">{value}</p>
    </Card>
  );
}
