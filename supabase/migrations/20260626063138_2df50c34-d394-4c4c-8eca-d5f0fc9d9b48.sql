-- Phase 1: scope handover to nurses, enrich profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS bio text,
  ADD COLUMN IF NOT EXISTS avatar_url text,
  ADD COLUMN IF NOT EXISTS email text;

-- Backfill email from auth.users
UPDATE public.profiles p
SET email = u.email
FROM auth.users u
WHERE p.id = u.id AND (p.email IS NULL OR p.email = '');

-- Update handle_new_user to also store email
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE chosen_role public.app_role;
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''), NEW.email);

  chosen_role := CASE
    WHEN NEW.raw_user_meta_data->>'role' = 'patient' THEN 'patient'::public.app_role
    ELSE 'nurse'::public.app_role
  END;

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, chosen_role);
  RETURN NEW;
END;
$function$;

-- Tighten handover_notes RLS — nurses only
DROP POLICY IF EXISTS "staff handover all" ON public.handover_notes;

CREATE POLICY "Nurses can view handover notes"
  ON public.handover_notes FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'nurse'));

CREATE POLICY "Nurses can create handover notes"
  ON public.handover_notes FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'nurse') AND author_id = auth.uid());

CREATE POLICY "Nurses can delete their own handover notes"
  ON public.handover_notes FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'nurse') AND author_id = auth.uid());