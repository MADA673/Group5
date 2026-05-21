
CREATE TABLE public.lab_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL,
  recorded_by uuid,
  test_date date NOT NULL DEFAULT CURRENT_DATE,
  hemoglobin numeric,
  hiv_status text CHECK (hiv_status IN ('negative','positive','unknown')),
  syphilis_status text CHECK (syphilis_status IN ('negative','positive','unknown')),
  malaria_status text CHECK (malaria_status IN ('negative','positive','unknown')),
  urine_protein text CHECK (urine_protein IN ('negative','trace','+','++','+++')),
  urine_glucose text CHECK (urine_glucose IN ('negative','trace','+','++','+++')),
  blood_group text CHECK (blood_group IN ('A','B','AB','O')),
  rhesus text CHECK (rhesus IN ('positive','negative')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_lab_results_patient ON public.lab_results(patient_id, test_date DESC);

ALTER TABLE public.lab_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff lab all" ON public.lab_results
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

CREATE POLICY "patient self lab" ON public.lab_results
  FOR SELECT TO authenticated
  USING (public.is_patient_of(patient_id));
