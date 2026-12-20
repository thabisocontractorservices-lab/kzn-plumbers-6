# KZN Plumbers | Phase 3A
## Start here

This patch targets the Matching full project with Growth OAuth and Growth Phase 2 already applied. It contains changed files only. Compare it with your current branch before merging and keep any work added since those packages. No customer exports, banking credentials, API keys or new package dependencies are included.

The programme starts paused. While paused a new request can be accepted without a referral fee agreement. Pausing never cancels an earlier covered offer. Requests created before activation remain outside the programme even if you assign a plumber later. Separately negotiated fees on older jobs remain manual. No existing commission data is imported or changed.

## Preview and release

1. Create a branch such as phase-3a-referrals. Extract the ZIP, merge the contents into the project root beside package.json and check the Git diff. Do not upload a single ZIP into the repository. Do not delete existing files. If using GitHub in the browser, drag the extracted folders and files together so bracketed folders like [id] keep their paths.
2. Use a separate Supabase preview project with the existing project schema, migrations up to 013, a test admin, a claimed test plumber and a second unrelated test account. Check Vercel preview environment variables point to that project. Avoid live mail and CRM credentials. In Supabase SQL Editor run supabase/migrations/014_referral_agreements.sql. This migration is additive. The edited app needs these columns before receiving traffic.
3. With Node 24 run npm ci, node scripts/referral-check.mjs and npm run check. Inspect the Vercel preview build logs. On the test database only, run scripts/verify-referrals.sql. It uses a claimed fixture plumber and rolls back its own changes. It is a test, never a production migration.
4. Sign in as an administrator. Open /admin/leads → Referral agreements, or /admin/agreements. Review the operator's registered details, terms and privacy notice. Set any negotiated rates in Business rates. The default is 10%. A waiver is 0%. Existing offers keep the rate fixed when first assigned. Changes only apply to future offers.
5. Select full invoice excluding VAT or labour and call-outs excluding VAT. Confirm the displayed text before activating for new requests. For preview, use a fictional operator. Run the checks below.
6. Before production activation, verify the legal entity, contact mailbox, authority, rounding, VAT on the fee itself, deadlines, scope, privacy, document retention and dispute process with your South African advisers. The public sample at /partnership illustrates a standard offer. The individual acceptance text in lib/referral.ts is the actual offer. Publish amended live wording under a new version and retain support for outstanding versions.
7. Take a database backup. Apply only migration 014 to production after verifying 013. Merge the reviewed branch. Keep fees paused until the deployment and onboarding are ready. Check any other live domains or older deployments with production database access. Review active GoHighLevel workflows and cached fields before activation. They must not forward homeowner information to prospective plumbers. Unaccepted plumber contact fields are blanked in new outgoing CRM events. Existing external workflows and direct directory calls require a separate review.
8. Confirm the new production deployment is serving both admin and plumber screens. Configure the actual operator and verified rates in production, activate, then monitor the first offer. No customer or plumber has been messaged by this package.

## Preview checklist

- Open /admin/agreements while logged out and as a plumber. Administrator settings must be inaccessible. A plumber history request must be limited to their own business and accepting account.
- Create a test job before activation. Assign it after activation. Confirm it remains outside the programme. An earlier arrangement such as the 25 Seven Assist project must not acquire an automatic charge.
- Activate with an example business in preview. Create a fresh test request including a distinctive fake contact string in notes, suburb and a test photo. In the unaccepted plumber list, detail response and alert email verify no name, contact, exact suburb, description or photo link is present. Check the admin WhatsApp alert template too.
- Review the displayed version, operator, business, amount and payment basis. Try submitting with a missing name or either box unticked. Decline an offer. Confirm that no contact details or signed agreement appear. Check that a different plumber cannot open this assignment by URL. Try changing an unsigned managed assignment to accepted via admin. It must fail.
- Change a plumber's rate from 10% to 7.5% after offering a job. The old offer should still show 10%. A new offer should show 7.5%. Confirm a 0% waiver still requires acceptance.
- Accept with a sample representative and both checks. Check the contact and photo unlock. Submit the same acceptance again. There must be only one record and no second charge. Download the same text from /dashboard/agreements and /admin/agreements. Check job reference, business, representative, time, rate and full text. The server retains the authenticated user ID.
- Mark the sample lead completed. In /admin/growth expand that job. Select the business actually paid, check its signed rate and enter the eligible receipts and invoice reference. Verify the fee from the bank statement before entering the cumulative commission and EFT reference. A sample R1,550 at 10% with R155 collected leaves R0. Check that a wrong rate, missing invoice on a managed job, missing EFT reference on a nonzero collection or overpayment is rejected.
- Record only confirmed amounts. On an older job no rate is prefilled. Check whether a payment is already entered before updating anything. Do not count quoted amounts as eligible receipts. Do not enter a speculative amount for a missing invoice.

## Operating limits

- This release implements acceptance and a manual reconciliation bridge. The Growth Centre still records one cumulative amount for one paid business per completed lead. Do not use it as a multi-plumber ledger. Keep a separate record of instalments and refunds while work is in progress. There is no automated billing, bank feed, bank transfer, invoice upload, payment verification, overdue calculation, suspension, WhatsApp reminder or escrow release.
- The terms allow external documents. Use an agreed private channel for quotes and invoices. Store references only in the tracker. Do not enter bank account numbers, passwords or proof-of-payment images in reference fields.
- Access protection applies to platform-managed requests. It cannot withdraw details previously shared, remove saved copies, control third-party automations or charge for unrelated directory calls. No user data is included in the offline demonstration.
- To pause new agreements use /admin/agreements. Existing signed records and covered offers persist. If an incident requires rollback, stop new assignments and use a compatible release retaining the server-side checks. Do not revert to a release exposing job notes or photos before acceptance. Keep migration 014 and all evidence. Do not delete the agreement tables.

## Verification included

Offline checks exercise the terms, consent logic, mocked lead reads and fee validation. They do not connect to production. The staging SQL and full application build require your actual preview environment.
