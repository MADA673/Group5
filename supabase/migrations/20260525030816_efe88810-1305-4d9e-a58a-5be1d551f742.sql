
CREATE TABLE public.handover_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL,
  shift TEXT NOT NULL DEFAULT 'day',
  facility_id UUID,
  summary TEXT NOT NULL,
  patients_on_watch TEXT,
  pending_tasks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.handover_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff handover all"
ON public.handover_notes FOR ALL TO authenticated
USING (public.is_staff(auth.uid()))
WITH CHECK (public.is_staff(auth.uid()));

CREATE INDEX idx_handover_notes_created_at ON public.handover_notes (created_at DESC);
