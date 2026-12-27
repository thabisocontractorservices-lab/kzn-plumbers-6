import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy — KZN Plumbers Directory",
  description: "Privacy policy for kznplumbers.co.za — how we collect, use, share, retain, and protect personal information.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <>
      <section className="bg-gradient-to-br from-brand to-brand-dark text-white py-10 sm:py-14 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto text-center">
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold mb-2">Privacy Policy</h1>
          <p className="text-sm opacity-80">Last updated: 21 December 2026</p>
        </div>
      </section>

      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 prose prose-gray max-w-none prose-headings:font-display prose-headings:font-bold">
        <h2>1. Introduction</h2>
        <p>
          KZN Plumbers Directory (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;) operates the website
          kznplumbers.co.za. This Privacy Policy explains how we collect, use, disclose, and safeguard your information
          when you visit our website or use our services.
        </p>
        <p>
          We are committed to protecting your privacy in accordance with the Protection of Personal Information Act
          (POPIA) of South Africa.
        </p>

        <h2>2. Information We Collect</h2>
        <h3>Personal information you provide</h3>
        <ul>
          <li><strong>Plumber accounts:</strong> Full name, email address, phone number, WhatsApp number, business trading name, area of operation, PIRB registration number, specialties, hourly rate, profile photos, work photos, certifications, website and social media links.</li>
          <li><strong>Homeowner accounts:</strong> Full name, email address, area.</li>
          <li><strong>Reviews:</strong> Reviewer name, star rating, review text.</li>
          <li><strong>Bookings:</strong> Customer name, phone number, email, job description, preferred date/time.</li>
          <li><strong>Contact form:</strong> Name, email, phone, message.</li>
          <li><strong>Invoices:</strong> Customer name, address, phone, email, line item details.</li>
        </ul>

        <h3>Information collected automatically</h3>
        <ul>
          <li><strong>Optional analytics:</strong> With your consent, Google Analytics 4 collects usage information such as pages visited, device type, interaction timing, and approximate location. We do not send booking descriptions or contact-form messages to Google Analytics.</li>
          <li><strong>First-party conversion records:</strong> We record limited operational events such as a WhatsApp click or completed booking, including the profile, source page, area or service filter. These records are used to measure whether the directory produces useful connections and exclude message content.</li>
          <li><strong>Browser storage and cookies:</strong> Essential cookies support authentication. Your analytics choice is stored in the browser. We do not use the directory for advertising personalisation.</li>
          <li><strong>Directory area preference:</strong> When you choose an area or open an area-specific homepage link, the functional <code>kzn_directory_area</code> cookie remembers only that coarse directory area (or your explicit All KZN choice) on this browser for 30 days. The homepage uses it to show that area on a return visit; an area in the URL always takes precedence. This preference does not contain an address, coordinates, search text or account details. We do not request GPS permission or infer your location from your IP address for directory searches. Change the area selector, choose All KwaZulu-Natal to stop local filtering, or clear this cookie in your browser to forget the preference. Searches still work if cookies are blocked.</li>
        </ul>

        <h2>3. How We Use Your Information</h2>
        <ul>
          <li>To create and manage your account</li>
          <li>To display your plumber profile on the public directory</li>
          <li>To process bookings and connect homeowners with plumbers</li>
          <li>To send email notifications (registration confirmations, booking alerts, claim updates)</li>
          <li>To improve our website and services</li>
          <li>To comply with legal obligations</li>
        </ul>

        <h2>4. How We Share Your Information</h2>
        <p>We do not sell your personal information to third parties. We may share information with:</p>
        <ul>
          <li><strong>Service providers:</strong> Supabase (database hosting), Vercel (website hosting), Resend (email delivery), GoHighLevel (customer messaging and quote-request follow-ups), Google (analytics and reviews API). These providers process data on our behalf under their own privacy policies.</li>
          <li><strong>Public display:</strong> Plumber profiles can show the trading name, area, listed services, ratings, work photos, trust state, and credential identifiers or labels. Private evidence files are not published as general downloads.</li>
          <li><strong>Legal requirements:</strong> We may disclose information if required by law or to protect our rights.</li>
        </ul>

        <h2 id="quote-requests">4A. Free Estimates and Quote Requests</h2>
        <p>When you ask for a free estimate or a quote, we collect your name, cellphone and WhatsApp number, optional email, your suburb and area, the job you need done, how urgent it is, your description and any photos you upload. We also record which page or advert brought you to the site (for example a Google or Facebook campaign tag) so we can see which channels help homeowners.</p>
        <ul>
          <li><strong>Who sees it:</strong> KZN Plumbers staff manage the request. Selected plumbers see a reference, general area, service, urgency and any indicative estimate. We release your contact details, suburb, description and uploaded photos to an assigned plumber once they accept. For covered jobs, they must first agree to the displayed referral terms.</li>
          <li><strong>Photos</strong> are stored privately and only shown to KZNPlumbers staff and the plumbers on your job, through links that expire.</li>
          <li><strong>Why:</strong> to give you an indicative price, connect you with a plumber, follow up on whether you were helped, and prevent spam. The estimate is indicative only and is not a quotation.</li>
          <li><strong>Marketing:</strong> we only send tips or offers if you ticked the optional marketing box. You can opt out at any time.</li>
          <li><strong>Our tools:</strong> requests are stored with Supabase and emailed through Resend. We may email you to check whether a plumber has contacted you or completed work. We store the reminder history and your answers with the request so our team can assist. You can stop reminders for that request using the link in the email or reply STOP for our team to process. When our GoHighLevel integration is enabled, we also share your contact and job details and the assigned plumbers with that provider for service updates. It may process data outside South Africa on our behalf.</li>
          <li><strong>How long:</strong> we keep quote requests for up to 24 months so we can handle complaints and measure plumber response, then delete or anonymise them. Ask us to delete yours sooner at any time.</li>
        </ul>

        <h3>Referral agreements and fee records</h3>
        <p>For participating businesses we record the job reference, business and account identifiers, authorised representative, acceptance time, rate, calculation basis and full agreed terms. Acceptance is optional. Without it a covered job stays private. We use this information to administer referrals, check payments and resolve disputes. A plumber may pay us a fee. The customer does not owe that referral fee.</p>
        <p>Only authorised staff and the accepting business account can access acceptance records through the platform. Records are stored with Supabase separately from customer requests. We retain them for as long as needed for the agreement, accounting obligations or disputes, then delete or anonymise them. Contact us below to request access or correction.</p>
        <h2>5. Data Security</h2>
        <p>
          We use industry-standard security measures to protect your data, including encrypted connections (HTTPS/SSL),
          secure authentication (Supabase Auth), and row-level security policies on our database. Passwords are hashed
          and never stored in plain text.
        </p>

        <h2>6. Your Rights Under POPIA</h2>
        <p>As a South African data subject, you have the right to:</p>
        <ul>
          <li>Access your personal information</li>
          <li>Request correction of inaccurate information</li>
          <li>Request deletion of your personal information</li>
          <li>Object to the processing of your personal information</li>
          <li>Lodge a complaint with the Information Regulator</li>
        </ul>
        <p>
          To exercise any of these rights, contact us at{" "}
          <a href="mailto:thabiso@kznplumbers.co.za">thabiso@kznplumbers.co.za</a>.
        </p>

        <h2>7. Data Retention</h2>
        <p>
          We retain your personal information for as long as your account is active or as needed to provide our services.
          If you request account deletion, we will remove your personal information within 30 days, except where we are
          required to retain it by law.
        </p>

        <h2>8. Children&apos;s Privacy</h2>
        <p>
          Our services are not intended for children under 18. We do not knowingly collect personal information from
          children.
        </p>

        <h2>9. Changes to This Policy</h2>
        <p>
          We may update this Privacy Policy from time to time. We will notify users of material changes by posting the
          updated policy on this page with a new &ldquo;Last updated&rdquo; date.
        </p>

        <h2>10. Contact Us</h2>
        <p>If you have questions about this Privacy Policy, contact us at:</p>
        <ul>
          <li><strong>Email:</strong> <a href="mailto:thabiso@kznplumbers.co.za">thabiso@kznplumbers.co.za</a></li>
          <li><strong>Website:</strong> <a href="/contact">kznplumbers.co.za/contact</a></li>
        </ul>
      </article>
    </>
  );
}
