
# Trim, refine, and extend the maternal-care system

Two phases. Phase 1 removes/scopes what's not needed. Phase 2 adds new value.

---

## Phase 1 — Remove & scope down (do first)

### 1. Remove Bulk SMS feature
- Delete `src/routes/app.bulk-sms.tsx` and `src/lib/sms.ts`.
- Remove the "Bulk SMS" link from the sidebar in `src/routes/app.tsx`.
- Push notifications now cover patient outreach.

### 2. Scope handover notes to nurses only
- Add a role gate in `src/routes/app.handover.tsx`: only `nurse` can view/create. Admins/doctors get a friendly "Nurses only" message.
- Update sidebar in `src/routes/app.tsx` to show the Handover link only when `role === 'nurse'`.
- RLS migration: tighten `handover_notes` policies so only users with the `nurse` role can `SELECT` / `INSERT` / `DELETE`. (Currently any staff can.)

### 3. Enrich profiles (email + photo + bio)
- Migration: add `phone`, `bio`, `avatar_url`, `email` (synced from auth) columns to `public.profiles`.
- Create a Supabase Storage bucket `avatars` (public read, owner write) for profile pictures.
- Update profile dialog in `src/routes/app.tsx`:
  - Avatar upload with preview (uses the new bucket).
  - Editable: full name, phone, bio.
  - Email shown read-only (used so push reminders include the right contact).
- Patient portal header shows the mother's avatar too.
- *Note:* Push notifications already work via VAPID without email — but storing the verified email is useful so admins can fall back to email reminders later.

---

## Phase 2 — New features

### 4. Appointments & calendar
- New route `src/routes/app.appointments.tsx`:
  - Month + week calendar view (using existing `@/components/ui/calendar`) of all ANC visits.
  - Filter by nurse / village / risk.
  - Click a day → list of appointments → quick reschedule or mark attended.
- New "Book appointment" dialog on the patient profile (`app.patients.$id.tsx`) that writes to `antenatal_visits.scheduled_for`.
- Patient portal: mother sees her own upcoming appointments on a mini calendar.

### 5. Reports & analytics dashboard
- New route `src/routes/app.reports.tsx` (admin + doctor):
  - Monthly counts: new registrations, ANC visits done, deliveries, referrals, high-risk mothers.
  - Breakdown by village and by nurse.
  - Charts via existing `@/components/ui/chart` (Recharts).
  - "Export CSV" button for each report (client-side CSV).

### 6. Chichewa language toggle
- Extend `src/lib/i18n.tsx` with a full Chichewa dictionary covering all UI strings (nav, forms, notifications, patient portal, errors).
- Language toggle (EN / CH) in the header next to the bell icon; persists to `localStorage` and `profiles.preferred_language`.
- Patient portal defaults to Chichewa for new patient accounts.

### 7. Patient portal expansion

**a. Message a nurse**
- New `patient_messages` table: `id`, `patient_id`, `from_user_id`, `to_user_id` (nullable = any nurse), `body`, `read_at`, `created_at`.
- Mother → simple thread view in patient portal.
- Nurses → "Messages" inbox in `/app`, with unread badge in the sidebar.
- New message triggers a push notification to the recipient.

**b. Daily symptom check-in**
- New `symptom_checkins` table: `patient_id`, `date`, `swelling`, `bleeding`, `severe_headache`, `blurred_vision`, `fever`, `reduced_movement`, `notes`, `risk_flag` (auto-computed).
- Mother fills a short daily form in the portal.
- If any red-flag symptom is checked, the row's `risk_flag` is set and a push notification fires to all nurses with a link to the patient profile.
- Patient profile shows a "Recent check-ins" tab so the nurse sees the trend.

**c. Educational content library**
- Extend the existing `health_tips` table with `category` (nutrition / warning-signs / labour / breastfeeding / mental-health), `body_long` (markdown), `image_url`, `video_url`, `language` (en/ch).
- Patient portal: "Learn" tab — browse by category, filter by trimester, search.
- Admin route `app.content.tsx` to create/edit/delete tips (admin only).

---

## Technical notes

- All new tables follow the GRANT → RLS → policies pattern.
- Symptom red-flag detection runs in a `BEFORE INSERT` trigger; the push notification is fired from a server function called after insert (keeps secrets out of the DB).
- Avatar uploads validated to ≤ 2 MB, jpg/png/webp.
- Calendar uses the same Navy Authority design tokens — no new colors.
- Sidebar reorders to: Dashboard · Patients · Appointments · Messages · Notifications · Reports · Handover (nurses) · Admin (admin).

## Out of scope (for now)

- Inventory / drug stock tracking (can be a later phase).
- Mother-to-mother chat or group forums.
- Voice/video messages.
- Offline sync of new tables (existing PWA shell stays as-is).

---

Reply **proceed** and I'll start with Phase 1 (removals + profile upgrade) before moving on.
