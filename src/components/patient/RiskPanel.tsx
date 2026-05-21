import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, ShieldCheck, ShieldAlert } from "lucide-react";
import type { RiskResult } from "@/lib/risk";

export function RiskPanel({ risk }: { risk: RiskResult }) {
  const tone =
    risk.level === "high"
      ? { bg: "bg-destructive/10 border-destructive/30", text: "text-destructive", Icon: ShieldAlert, label: "High risk" }
      : risk.level === "moderate"
      ? { bg: "bg-amber-500/10 border-amber-500/30", text: "text-amber-700 dark:text-amber-400", Icon: AlertTriangle, label: "Monitor" }
      : { bg: "bg-emerald-500/10 border-emerald-500/30", text: "text-emerald-700 dark:text-emerald-400", Icon: ShieldCheck, label: "Low risk" };

  return (
    <Card className={`p-4 mt-6 border ${tone.bg}`}>
      <div className="flex items-start gap-3">
        <tone.Icon className={`h-5 w-5 mt-0.5 ${tone.text}`} />
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h3 className={`font-semibold ${tone.text}`}>{tone.label}</h3>
            <span className="text-xs text-muted-foreground">score {risk.score}/100</span>
          </div>
          {risk.factors.length === 0 ? (
            <p className="text-sm text-muted-foreground mt-1">No risk factors detected from recorded data.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {risk.factors.map((f, i) => (
                <Badge
                  key={i}
                  variant={f.severity === "high" ? "destructive" : "secondary"}
                  className="font-normal"
                >
                  {f.label}
                </Badge>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground mt-2">
            Heuristic indicator — confirm with full clinical assessment.
          </p>
        </div>
      </div>
    </Card>
  );
}
