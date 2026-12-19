# KZN Plumbers Growth Centre • Google OAuth

This cumulative update replaces the Growth Update and Keyless packages. Extract and merge into the existing KZN Matching project root on a branch. Preserve other changes in AdminWorkspace.tsx and vercel.json. Keep the SHA256SUMS.txt file for local package verification only. Run npm ci and npm run build. Review the preview before merging. Google login is restricted to production at www.kznplumbers.co.za.

1. Run supabase/migrations/011_growth.sql then 012_growth_google.sql in Supabase SQL Editor. Keep existing Supabase server configuration.
2. Enable Search Console API. Keep the Search Console domain owner's Google account as a test user. Save webmasters.readonly in Data access. Check the same OAuth web client whose GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are configured in Vercel. Its exact redirect URI must be
https://www.kznplumbers.co.za/api/admin/growth/google/callback
3. In Mac Terminal run openssl rand -hex 32 and paste only the output into a new sensitive Production variable named GROWTH_TOKEN_KEY. Keep it private and stable. Changing it requires reconnecting. Preserve CRON_SECRET. OPENAI_API_KEY is optional for drafting. Never commit credentials.
4. After deployment sign in as admin, visit https://www.kznplumbers.co.za/admin/growth and choose Connect Google. Use the verified owner of the domain property. Grant read-only access, click Refresh Google and compare the dates against Search Console.
5. Weekly imports run Mondays at 07:00 South African time. While External OAuth is in Testing, expect to reconnect after seven days. Complete Google's production requirements before relying on unattended refresh. Check cron logs and Latest weekly snapshot. To disconnect, revoke app access in Google Account and delete row 1 from public.growth_google. Historical snapshots remain until separately removed.
