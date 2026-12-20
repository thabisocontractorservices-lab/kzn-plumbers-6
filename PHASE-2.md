# KZN Plumbers • Growth Centre

Patch for the Matching full project with Growth OAuth installed. Compare all files with the current branch before merging. Keep newer work. No new packages or secrets.

1. Create a branch and unpack the ZIP at repository root, preserving paths. Run the normal build in a preview. The three public page files can be reviewed and released separately from the dashboard. The review queue never edits the site.
2. After migrations 009–012, run supabase/migrations/013_growth_tracking.sql in the appropriate Supabase SQL editor before testing the dashboard. Use a test project and sample jobs for preview. Keep service credentials server-side. Confirm a signed-out user cannot access /admin/growth or its API.
3. On /admin/growth check Refresh Google with the existing OAuth configuration. If production credentials are unavailable in preview use local CSV imports instead. The existing Monday 05:00 UTC job stores a rolling 28-day report. Verify its next run in Vercel logs. The dashboard loads the newest saved snapshot and compares the top five displayed rows against an earlier snapshot, preferring non-overlapping windows. CSV imports do not use this comparison. AI requests remain manual.
4. Check /admin/leads. Record the actual status of each request. On Growth Centre expand a completed job. Test R1,000 at 10% with R40 collected. Expect R60 outstanding. Enter cumulative amounts, never incremental payments. Use the agreed rate. The latest save replaces previous values. This is a tracking aid, not a payment system. Latest 200 valid requests only, separate from the rolling 28-day count.
5. Check Search Console query and page together before approving each candidate. Capture baseline clicks, impressions, CTR and average position for the specific URL and query. Paste into the proposal if outside the top five. Save, approve, then mark implemented only after deployment. Review after 28 complete days with the same filters. Treat December seasonality and ranking changes as possible influences. Track estimate requests separately until attribution is verified.

| Search | Candidate URL | Test |
| --- | --- | --- |
| plumber durban | /plumbers/durban | Local title, quote description and leak guide link |
| plumber near me and plumbers near me | / | Local estimate title and photo description |
| leak detection durban | /services/leak-detection | Inspection scope, report and repair questions |
| plumbers pinetown | /plumbers/pinetown-hillcrest | Quote title and travel and access details |

Check mobile layout, estimate links, correct canonical tags and unchanged pagination before merging. To revert, roll back the deployment and keep the new tables for existing records.
