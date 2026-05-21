import { Card } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from "recharts";

interface Visit {
  visit_date: string;
  weight: number | null;
  bp: string | null;
}

function parseSys(bp: string | null): number | null {
  if (!bp) return null;
  const m = bp.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
  return m ? Number(m[1]) : null;
}
function parseDia(bp: string | null): number | null {
  if (!bp) return null;
  const m = bp.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
  return m ? Number(m[2]) : null;
}

export function VitalsTrends({ visits }: { visits: Visit[] }) {
  // chronological for charting
  const data = [...visits]
    .sort((a, b) => a.visit_date.localeCompare(b.visit_date))
    .map((v) => ({
      date: v.visit_date.slice(5),
      weight: v.weight,
      sys: parseSys(v.bp),
      dia: parseDia(v.bp),
    }));

  if (data.length < 2) {
    return (
      <Card className="p-4 mt-4">
        <h3 className="font-semibold text-sm">Vitals trends</h3>
        <p className="text-xs text-muted-foreground mt-1">
          Record at least 2 ANC visits to see weight and BP trends.
        </p>
      </Card>
    );
  }

  return (
    <Card className="p-4 mt-4">
      <h3 className="font-semibold text-sm mb-3">Vitals trends</h3>
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <p className="text-xs text-muted-foreground mb-1">Weight (kg)</p>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 5, right: 10, bottom: 0, left: -10 }}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} domain={["auto", "auto"]} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="weight" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div>
          <p className="text-xs text-muted-foreground mb-1">Blood pressure (mmHg)</p>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 5, right: 10, bottom: 0, left: -10 }}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} domain={[40, 180]} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <ReferenceLine y={140} stroke="hsl(var(--destructive))" strokeDasharray="3 3" />
                <ReferenceLine y={90} stroke="hsl(var(--destructive))" strokeDasharray="3 3" />
                <Line type="monotone" dataKey="sys" name="Systolic" stroke="hsl(var(--destructive))" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                <Line type="monotone" dataKey="dia" name="Diastolic" stroke="hsl(var(--accent))" strokeWidth={2} dot={{ r: 3 }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </Card>
  );
}
