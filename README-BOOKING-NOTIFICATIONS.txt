KZN PLUMBERS — OWNER BOOKING ALERT

This complete project is based on the project zip you supplied dated 2026-11-04. Two existing files were updated: lib/email.ts and app/api/bookings/route.ts. No database change is needed for the new notification.

Booking alerts default to thabiso@kznplumbers.co.za. If BOOKING_ADMIN_EMAIL is already set in Vercel, its value takes priority. Set that variable to thabiso@kznplumbers.co.za, or remove the override if appropriate, then redeploy. This variable only controls these new profile booking notifications.

The separate /api/leads workflow in the supplied project already attempts an owner email using LEADS_ADMIN_EMAIL, falling back to ADMIN_EMAIL. To receive notifications from that separate form at the same address, set LEADS_ADMIN_EMAIL in Vercel to thabiso@kznplumbers.co.za. This does not change the recipient for other existing ADMIN_EMAIL messages.

Before replacing files in GitHub, compare the existing repository to the supplied archive: this ZIP is a full snapshot, and uploading it wholesale could overwrite changes made since that snapshot. Safest: use a new branch, compare the files, and merge only the intended changes. The zip retains the folder kzn-plumbers-6-main; upload its CONTENTS at the repository root rather than nesting that folder in the repository.

Check that RESEND_API_KEY is configured in Vercel and FROM_EMAIL is a sender on your verified Resend domain. Keep secrets out of GitHub. Changes to Vercel environment variables require a new deployment.

After deployment, test a clearly labelled profile booking with your own details, then check the booking, the recipient inbox and Resend email activity. Check that the existing lead flow still notifies customer and plumber. The patch sends after the booking is saved; email failures do not undo bookings, and there is no automatic retry. Check Vercel function logs for '[bookings] Owner notification failed' and '[email]'. Direct phone calls or WhatsApp clicks outside a booking form are not captured.

Validation: locally tested email composition and simulated sending, HTML escaping, South Africa timezone, idempotency, and failure behavior. Full Next.js build and live end-to-end testing were not performed.
