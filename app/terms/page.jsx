import LegalPage, { SUPPORT_EMAIL } from "../_components/LegalPage";

export const metadata = {
  title: "Terms of Service | ReelForge",
  description: "Terms governing your use of ReelForge and credit purchases.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      summary="The rules and responsibilities for using ReelForge to create AI-generated short videos."
      lastUpdated="December 20, 2026"
    >
      <section>
        <h2>1. Eligibility and accounts</h2>
        <p>
          You must provide accurate account information and keep your sign-in
          credentials secure. You are responsible for activity that takes place
          under your account.
        </p>
      </section>

      <section>
        <h2>2. Credits and payments</h2>
        <ul>
          <li>
            New accounts may receive complimentary starter credits to try the
            service.
          </li>
          <li>
            Additional credits are sold as one-time prepaid packs priced in INR
            through Razorpay. Credits are added only after payment capture is
            verified.
          </li>
          <li>
            Credits have no cash value, are non-transferable, and are deducted
            when a video generation job is submitted.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Acceptable use</h2>
        <p>You agree not to use ReelForge to create or distribute:</p>
        <ul>
          <li>
            Illegal, defamatory, fraudulent, hateful, or non-consensual content.
          </li>
          <li>
            Content that infringes copyright, trademark, publicity, or privacy
            rights.
          </li>
          <li>
            Automated scraping, rate-limit evasion, or attempts to compromise
            security or billing systems.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. AI-generated outputs</h2>
        <p>
          Scripts, voices, images, and captions are produced using automated AI
          models and may occasionally contain inaccuracies or artifacts. You are
          responsible for reviewing every video before publishing or sharing it.
        </p>
      </section>

      <section>
        <h2>5. Availability and liability</h2>
        <p>
          We work to keep ReelForge reliable, but uninterrupted availability is
          not guaranteed due to third-party AI and cloud dependencies. To the
          extent permitted by law, ReelForge is provided &ldquo;as is&rdquo;
          without warranties, and our total liability is limited to the amount
          you paid in the preceding 3 months.
        </p>
      </section>

      <section>
        <h2>6. Changes and contact</h2>
        <p>
          We may update these terms as the product evolves. Continued use after
          updates means you accept the revised terms. Questions can be sent to{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="font-medium text-primary hover:underline"
          >
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </section>
    </LegalPage>
  );
}

