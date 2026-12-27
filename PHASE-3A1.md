# KZN Plumbers | Email follow-ups · Phase 3A.1

This is an incremental update for the Matching project with Growth OAuth, Growth Phase 2 and Referral Agreements Phase 3A installed through database migration 014. It adds no npm dependencies. Do not replace a newer full project with this patch. Compare the six existing files in the patch against your branch and merge any later edits. All other paths are new.

## Start with the safe preview

1. Open the separate offline HTML demo in a browser. It uses fictional requests and a simulated clock. Try **+15 min** and **Reset**, then **Plumber accepts 9001** and **+15 min**. Check the difference. Select **Simulate due emails** twice, then try **Homeowner reply**. There is no email connection in the demo.
2. Create a GitHub branch from the current KZN Plumbers repository. Extract the ZIP. Merge the extracted contents into the repository root beside package.json. Do not place the ZIP or demo in the repository. Review the changes to vercel.json, proxy.ts, the GoHighLevel integration, leads navigation and privacy notice. Keep other schedules and redirects. The new worker uses a five-minute Vercel schedule on Pro or Enterprise. Hobby rejects this schedule.
3. Use an isolated Supabase preview project with migrations through 014. Run **supabase/migrations/015_follow_ups.sql** once in the SQL editor. Run **scripts/verify-followups.sql** there as a separate preview-only check. It should finish without an exception and roll back its fixtures. Never use the verification file as a migration.
4. Point the preview branch at the isolated project. Leave live sending disabled. Omit production mail credentials in preview and set KZN_GHL_PAUSED=true there. Existing instant confirmation, assignment and other app emails operate independently from this patch. Use fictional fixtures and test accounts only.
5. With Node 24, run the following checks from the project root.

    npm ci
    node scripts/referral-check.mjs
    node scripts/followup-check.mjs
    npm run check

6. Verify a successful Vercel preview build. Sign in as an administrator. Open **Leads → Follow-ups** or /admin/follow-ups. For a request created less than seven days ago, check the draft, reference link, Pause, Paused and Resume. Test a lead without a homeowner email. Verify an unclaimed emergency with a notified test assignment. A signed-out visitor and a plumber must have no access to the admin screen or its API. A page visit to /follow-up without an email link must do nothing. The unauthenticated cron endpoint must return 401.

## Timing and actions

| Trigger | What happens if still relevant |
| --- | --- |
| 15 minutes after prompt notification of an emergency | One reminder per notified or viewed assignment if nobody accepted. The reminder window ends at 30 minutes from request creation. LEADS_AUTO_NOTIFY=false disables this nudge. |
| 30 minutes after an emergency request or 2 hours after another request | Alert admin if nobody accepted. Check the request before reassigning. |
| 24 hours after creation | Ask the homeowner whether contact happened if it is still unconfirmed. |
| 48 hours after an assignment was accepted | Ask that plumber to record an update if the request has no known quote or win. |
| 5 days after creation | Ask the homeowner about progress on an active matched request. |
| A homeowner asks for help, is waiting, reports completion or no longer needs service | Hold further routine checks for review. The admin dashboard lists the answer. The next check can alert the admin by email for a current, active request. Verify the outcome in Leads before marking the alert reviewed. A completion or cancellation answer continues to suppress further routine reminders. |
| No usable homeowner email | Send the admin a manual check task. The admin must contact the customer separately and record the outcome. |

Ordinary emails run from 08:00 to before 18:00 South African time. After-hours messages move to the next 08:00. Emergency reminders, emergency admin escalation and reply alerts can run at any hour. Checks run every five minutes, so allow for scheduling and delivery delays. Use direct human dispatch for emergencies.

A request must have sharing consent and an active status. Known duplicates, flagged spam, closed jobs and holds are excluded. The worker considers only the first seven days after creation. Routine reminders expire after a day or sooner at the end of that window. Emergency alerts expire after an hour. Late acceptances may need manual follow-up. The reply link itself lasts seven days from the first send attempt. A late answer remains visible in History and, where applicable, Needs review even after admin email alerts stop.

## Production checklist

After preview checks pass, back up the production database and apply **only migration 015** after 014. Merge the reviewed branch. Leave sending off for the first deployment and confirm the admin preview works. Applying SQL alone does not enrol requests or send email.

| Production variable | Setting |
| --- | --- |
| KZN_GHL_PAUSED | Set true to disable lead sync and the inbound GoHighLevel callback in this release. Also pause any queued sequences in HighLevel itself. This variable does not cancel external workflows. |
| KZN_FOLLOWUPS_LIVE | Leave unset or false initially. Set true only when ready for admin activation. |
| RESEND_API_KEY | Existing working server-side key. No secret belongs in GitHub, screenshots or chat. |
| FROM_EMAIL | Explicitly set a verified Resend sender, for example KZN Plumbers &lt;admin@kznplumbers.co.za&gt; if verified. Check other senders that use this variable. |
| LEADS_ADMIN_EMAIL | One monitored address that receives alerts and replies. Verify mailbox access. |
| CRON_SECRET | Existing random Vercel secret of at least 16 characters. Shared by cron jobs. Avoid disrupting other jobs. |
| NEXT_PUBLIC_SITE_URL | Use the actual canonical origin, https://kznplumbers.co.za or https://www.kznplumbers.co.za. Confirm links load on that host. |

Keep existing Supabase server credentials, admin settings, referral settings and worker configuration. VERCEL_ENV is supplied by Vercel. Never override it to pretend a preview is production. Do not use the NEXT_PUBLIC_ prefix for secrets or send switches. Disable email link rewriting or tracking on the sending domain if it interferes with the private link fragment. Treat personalised reply links as private and avoid forwarding them.

1. Check the active team and verify old GoHighLevel workflows and pending messages have stopped. The app blocks live activation while it detects configured, unpaused sync. The app cannot inspect independently scheduled campaigns.
2. After setting the production variables, redeploy. In /admin/follow-ups confirm the preview and click **Activate for new requests** when ready. This affects all new eligible leads. No previous leads are backfilled. Verify the timestamp of the last check after two cycles. A warning appears when the screen is refreshed after a 15-minute gap.
3. Monitor the first approved requests, the Resend activity log and the monitored inbox. History shows the latest 100 entries. Accepted means an email provider receipt, not delivery or a homeowner response. Review the admin list and handle manual checks daily. The team needs to process STOP sent by plain email manually using Pause. The web STOP control is automatic for that request, even after a previous reply. A homeowner stop cannot be removed using Resume.
4. A reply records an update in lead activity. No answer changes job status, triggers a fee, accepts work, moves funds or releases escrow. Check external quotes, invoices, EFT receipts, signed terms and actual work separately. Unagreed historical commissions stay manual. WhatsApp, SMS, document uploads, automated collection and bounce webhooks are outside this release.

## Monitoring and rollback

- Only service-role server code can read or write follow-up tables. The database retains delivery metadata, responses and review information for the life of the associated lead unless separately removed. The log stores message and reply digests instead of the message body, email address or raw response link. A GET never submits a response. Keep the mailbox monitored and link expiry in mind.
- The worker checks current status and recipient eligibility before sending. A unique database key, short claim lease and Resend idempotency key limit duplicate sends. Up to three attempts are allowed within 23 hours and before stage expiry. After uncertainty, check the provider before resending manually. A timed-out request might have reached the provider. Short emergency windows may expire before all retries.
- The worker handles up to 12 due items per run with a time budget. Watch the queue if volume grows. Every scheduled invocation uses Vercel Functions, including quick exits when disabled. Check the plan and usage. Existing cron schedules are preserved. See [Vercel limits](https://vercel.com/docs/cron-jobs/usage-and-pricing), [cron authentication](https://vercel.com/docs/cron-jobs/manage-cron-jobs) and [Resend retries](https://resend.com/docs/dashboard/emails/idempotency-keys).
- To stop all new sends immediately, click **Pause all**. An in-flight email may still arrive. Reactivation starts fresh and leaves previously enrolled requests for manual follow-up. Leave the reply endpoint available for at least seven days so recipients can still answer. For an operational shutdown also set KZN_FOLLOWUPS_LIVE=false and redeploy. For a code rollback, keep the additive database tables and monitor old links and the inbox. Reverting to older code can restore GoHighLevel sync if credentials are still configured. Keep workflows paused.
