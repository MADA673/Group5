// Clinical risk scoring for pregnancy
// Heuristic — flags common high-risk indicators. NOT a substitute for clinician judgement.

export interface RiskInput {
  dob: string | null;
  trimester: number | null;
  visits: Array<{
    visit_date: string;
    weight: number | null;
    bp: string | null;
    lab_results: string | null;
  }>;
  deliveriesCount: number; // parity proxy (prior deliveries on record)
  latestLab?: {
    hemoglobin: number | null;
    hiv_status: string | null;
    syphilis_status: string | null;
    urine_protein: string | null;
  } | null;
}

export interface RiskFactor {
  label: string;
  severity: "low" | "moderate" | "high";
  points: number;
}

export interface RiskResult {
  score: number; // 0-100
  level: "low" | "moderate" | "high";
  factors: RiskFactor[];
}

function parseBp(bp: string | null): { sys: number; dia: number } | null {
  if (!bp) return null;
  const m = bp.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
  if (!m) return null;
  return { sys: Number(m[1]), dia: Number(m[2]) };
}

function ageFromDob(dob: string | null): number | null {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const diff = Date.now() - d.getTime();
  return Math.floor(diff / (365.25 * 24 * 3600 * 1000));
}

export function computeRisk(input: RiskInput): RiskResult {
  const factors: RiskFactor[] = [];

  const age = ageFromDob(input.dob);
  if (age !== null) {
    if (age < 18) factors.push({ label: `Maternal age ${age} (adolescent)`, severity: "high", points: 25 });
    else if (age >= 35) factors.push({ label: `Maternal age ${age} (advanced)`, severity: "moderate", points: 15 });
  }

  if (input.deliveriesCount >= 4) {
    factors.push({ label: `Grand multipara (${input.deliveriesCount} prior births)`, severity: "moderate", points: 15 });
  }

  // Latest BP
  const latest = input.visits[0];
  const bp = parseBp(latest?.bp ?? null);
  if (bp) {
    if (bp.sys >= 160 || bp.dia >= 110) {
      factors.push({ label: `Severe hypertension (${bp.sys}/${bp.dia})`, severity: "high", points: 35 });
    } else if (bp.sys >= 140 || bp.dia >= 90) {
      factors.push({ label: `Elevated BP (${bp.sys}/${bp.dia})`, severity: "moderate", points: 20 });
    }
  }

  // Weight trend — loss between two most recent visits
  if (input.visits.length >= 2) {
    const w0 = input.visits[0]?.weight;
    const w1 = input.visits[1]?.weight;
    if (w0 != null && w1 != null && w0 < w1 - 1) {
      factors.push({ label: `Weight loss (${(w1 - w0).toFixed(1)} kg)`, severity: "moderate", points: 15 });
    }
  }

  // Labs keyword scan
  const labs = (latest?.lab_results ?? "").toLowerCase();
  if (/anaem|anemi|hb\s*[<≤]?\s*([6-9](\.|$)|10\.0)/i.test(labs)) {
    factors.push({ label: "Anaemia indicated", severity: "moderate", points: 15 });
  }
  if (/diabet|gdm|glucose.*high/.test(labs)) {
    factors.push({ label: "Gestational diabetes indicated", severity: "moderate", points: 20 });
  }
  if (/hiv\s*\+|reactive/i.test(labs)) {
    factors.push({ label: "HIV reactive", severity: "high", points: 25 });
  }
  if (/protein.*\+|proteinuria/i.test(labs)) {
    factors.push({ label: "Proteinuria (pre-eclampsia risk)", severity: "high", points: 25 });
  }

  // Structured lab results (override / supplement free-text scan)
  const lab = input.latestLab;
  if (lab) {
    if (lab.hemoglobin != null) {
      if (lab.hemoglobin < 7) factors.push({ label: `Severe anaemia (Hb ${lab.hemoglobin})`, severity: "high", points: 30 });
      else if (lab.hemoglobin < 11) factors.push({ label: `Anaemia (Hb ${lab.hemoglobin})`, severity: "moderate", points: 15 });
    }
    if (lab.hiv_status === "positive") factors.push({ label: "HIV positive", severity: "high", points: 25 });
    if (lab.syphilis_status === "positive") factors.push({ label: "Syphilis positive", severity: "high", points: 20 });
    if (lab.urine_protein === "++" || lab.urine_protein === "+++") {
      factors.push({ label: `Proteinuria ${lab.urine_protein} (pre-eclampsia)`, severity: "high", points: 25 });
    } else if (lab.urine_protein === "+") {
      factors.push({ label: "Proteinuria + (monitor)", severity: "moderate", points: 10 });
    }
  }

  // No ANC visits in third trimester
  if (input.trimester === 3 && input.visits.length === 0) {
    factors.push({ label: "No ANC visits recorded in 3rd trimester", severity: "high", points: 20 });
  }

  const score = Math.min(100, factors.reduce((s, f) => s + f.points, 0));
  const level: RiskResult["level"] = score >= 40 ? "high" : score >= 20 ? "moderate" : "low";
  return { score, level, factors };
}
