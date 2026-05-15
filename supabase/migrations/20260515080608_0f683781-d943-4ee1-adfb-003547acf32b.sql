
-- Patient account link + condition
ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS user_id uuid UNIQUE,
  ADD COLUMN IF NOT EXISTS condition text NOT NULL DEFAULT 'normal'
    CHECK (condition IN ('normal','monitor','critical'));

CREATE INDEX IF NOT EXISTS patients_user_id_idx ON public.patients(user_id);

-- Helper
CREATE OR REPLACE FUNCTION public.is_patient_of(_patient_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.patients
    WHERE id = _patient_id AND user_id = auth.uid()
  )
$$;

-- Patient self-read policies
CREATE POLICY "patient self select" ON public.patients
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE POLICY "patient self anc" ON public.antenatal_visits
  FOR SELECT TO authenticated USING (public.is_patient_of(patient_id));

CREATE POLICY "patient self deliveries" ON public.deliveries
  FOR SELECT TO authenticated USING (public.is_patient_of(patient_id));

CREATE POLICY "patient self postnatal" ON public.postnatal_visits
  FOR SELECT TO authenticated USING (public.is_patient_of(patient_id));

CREATE POLICY "patient self referrals" ON public.referrals
  FOR SELECT TO authenticated USING (public.is_patient_of(patient_id));

CREATE POLICY "patient facilities select" ON public.facilities
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'patient'));

-- Health tips
CREATE TABLE IF NOT EXISTS public.health_tips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage text NOT NULL CHECK (stage IN ('trimester_1','trimester_2','trimester_3','postnatal')),
  title text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.health_tips ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tips read all auth" ON public.health_tips
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "tips admin manage" ON public.health_tips
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));

INSERT INTO public.health_tips (stage, title, body) VALUES
('trimester_1','Take folic acid daily','Folic acid (400 mcg) helps prevent neural tube defects. Start as early as possible.'),
('trimester_1','Eat small, frequent meals','Reduces nausea and keeps your energy steady throughout the day.'),
('trimester_1','Attend your first ANC visit','Early antenatal check-ups catch risks early. Visit your facility now.'),
('trimester_2','Sleep on your left side','Improves blood flow to your baby and reduces swelling in your legs.'),
('trimester_2','Watch for warning signs','Severe headaches, blurred vision, or swelling — go to the facility immediately.'),
('trimester_2','Stay active gently','Short daily walks help circulation and prepare your body for delivery.'),
('trimester_3','Prepare your delivery bag','Pack clean clothes, baby wraps, soap, and your health passport.'),
('trimester_3','Know the signs of labour','Regular contractions, water breaking, or bleeding — go to the facility now.'),
('trimester_3','Have a transport plan','Arrange how you will get to the facility, day or night.'),
('postnatal','Exclusive breastfeeding','Breast milk only for the first 6 months — no water, no other foods.'),
('postnatal','Watch for danger signs','Heavy bleeding, fever, or severe pain — return to the facility immediately.'),
('postnatal','Attend postnatal check-ups','You and the baby need follow-up visits in the first 6 weeks.');

-- Honor chosen role on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $function$
DECLARE chosen_role public.app_role;
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));

  chosen_role := CASE
    WHEN NEW.raw_user_meta_data->>'role' = 'patient' THEN 'patient'::public.app_role
    ELSE 'nurse'::public.app_role
  END;

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, chosen_role);
  RETURN NEW;
END;
$function$;
