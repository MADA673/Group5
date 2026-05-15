## Add Patient Portal

Give pregnant mothers their own login so they can see their journey — appointments, trimester, lab results, health tips, and condition status.

### What gets built

**1. New `patient` role**
- Extend the `app_role` enum with `patient`
- Add `user_id` (uuid, nullable, unique) to `patients` table — links a patient record to an auth account
- Add `condition` column to `patients` — values: `normal`, `monitor`, `critical` (set by staff on the patient profile)
- Add a `health_tips` table seeded with tips per trimester (1, 2, 3, postnatal); admin can edit later

**2. Row-level security**
- Patients can `SELECT` only their own row in `patients`, `antenatal_visits`, `deliveries`, `postnatal_visits`, `referrals` (matched via `patients.user_id = auth.uid()`)
- Staff policies remain unchanged
- `health_tips` readable by any authenticated user

**3. Signup & routing**
- `/login` gets a tab toggle: **Health worker** vs **Expectant mother**
- Mother signup creates an auth user with role `patient` (no patient clinical record yet — staff link it later, or she enters her phone and staff matches it)
- After login, role drives redirect:
  - `nurse` / `doctor` / `admin` → `/app`
  - `patient` → `/patient`

**4. Staff side: link & set condition**
- On the staff patient profile (`/app/patients/$id`), add a small "Account" panel: enter the mother's email/user-id to link, plus a `condition` selector (normal / monitor / critical)

**5. New patient portal at `/patient`**
A clean, mobile-first dashboard showing only her data:
- Header card: name, current trimester, condition badge (green/amber/red)
- **Next appointment** — pulled from the most recent ANC visit's `next_visit_date` with countdown
- **My visits** — timeline of ANC + postnatal visits with weight, BP, labs, meds, notes
- **My delivery** — if recorded
- **Referrals** — facility + reason + status
- **Health tips for your trimester** — filtered tips based on her current trimester (or postnatal if delivered)
- **Critical alert banner** — if `condition = critical`, prominent red banner: "Please visit your facility as soon as possible."

### Technical notes

- Migration adds enum value + columns + `health_tips` table + RLS policies + seed data
- New `src/routes/patient.tsx` (layout) and `src/routes/patient.index.tsx` (dashboard) — guarded by role check
- Update `src/lib/auth.tsx` `signUp` to accept role and write into `user_roles` (override the default trigger by passing role in metadata, then upserting)
- Update `/app` guard to bounce patients to `/patient`, and vice versa
- Reuse existing Navy Authority design tokens — no new colors

### Out of scope (for this iteration)
- Patient editing her own clinical data (read-only)
- Messaging the doctor
- File uploads / scan images
