# KZN Plumbers • Green quote form

## Which ZIP to use

Use **KZN-Plumbers-GitHub-Update.zip** for an existing repository based on the supplied Booking Notifications project or the Phase 1 snapshot. This update includes the earlier Phase 1 changes, the light blue design, green buttons, photos and description on both the first and last steps, and a WhatsApp follow-up after submission. The homepage keeps the directory and the live project uses the existing APIs. Demo listings and the demo inbox are excluded.

**KZN-Plumbers-Full-Project.zip** is the complete source snapshot. It is a backup or starting point for a fresh repository. If you use it, the folder containing `package.json` is the project root. Avoid overwriting newer code in an existing repository with the full snapshot.

## Upload the update in GitHub

1. Extract the update ZIP on your computer.
2. In your repository, create a branch named `green-quote-form` from the branch you currently deploy. Switch to that branch. Open the folder that already contains `package.json`.
3. Choose **Add file → Upload files**. Drag the extracted contents together, including all folders, into that page. For example, the uploaded path for the form should be `components/leads/EstimateForm.tsx`. Keep the folder structure. A ZIP committed as a single file will leave the app unchanged.
4. Commit to the new branch. Open a pull request and review **Files changed** for any newer work in the same files. A repository that already has Phase 1 may show fewer differences.
5. If Vercel is connected, check the preview before merging. Merging into a production branch can trigger a live deployment. Keep the previous deployment available for rollback.

## What to check

- Use Node 24 and the existing lockfile. Run `npm ci`, `npm run check` and `node scripts/check-estimate-flow.mjs`.
- Keep existing secrets in Vercel. This update needs no new keys or schema changes. It assumes the existing leads schema, estimate rules and private Supabase bucket `lead-photos` from migration 009 are configured. No payment changes are included.
- Use test data and an isolated database for preview submissions. Route email to test recipients, leave CRM credentials disconnected and set `LEADS_AUTO_NOTIFY=false` for preview if necessary. That switch alone does not disable owner or homeowner email. Profile bookings and quote requests use separate notification settings.
- On `/` and `/get-estimate`, check mobile and desktop. Add and remove a photo, type a description, get an estimate, go back and check that the fields persist. Confirm that the description and images stay local until the final request. Try choosing a plumber, requesting assistance, and submitting with optional marketing off. Verify the stored description and photos in the admin view and confirm access to contact details after acceptance.
- After submission, inspect the message and request reference. The default KZN Plumbers destination is 060 992 2848. An existing `NEXT_PUBLIC_KZN_WHATSAPP_NUMBER` override takes precedence. The homeowner chooses whether to send the prepared message. Photos, notes and the private access token are excluded from the WhatsApp draft.
- The instant price guide uses the job type and urgency. Plumbers can review the photos and description when quoting. The 90% figure is a goal for plumber quotes. No measured accuracy rate was supplied. To evaluate it, compare original written quotes with final prices for the same scope of work.

## Validation

The production build, lint, TypeScript checks, 119 automated tests and 10 offline estimate-flow checks passed on Node 24. Local checks covered the homepage, estimate page, prefilled URL, confirmation page and coast artwork. Live storage, database writes, real notifications and WhatsApp delivery were not tested. The earlier verification documents in this repository refer to their respective releases.
