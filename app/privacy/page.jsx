import LegalPage, { SUPPORT_EMAIL } from "../_components/LegalPage";

export const metadata = {
  title: "Privacy Policy | ReelForge",
  description: "How ReelForge collects, uses, and protects your data.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      summary="How we collect, process, store, and protect your information when you use ReelForge."
      lastUpdated="December 20, 2026"
    >
      <section>
        <h2>1. Information we collect</h2>
        <ul>
          <li>
            <strong>Account information:</strong> your name, email address,
            profile image URL (when provided by Google sign-in), and Firebase
            user identifier.
          </li>
          <li>
            <strong>Content you create:</strong> video titles, topics, scripts,
            visual style, voice and caption selections, generated audio, scene
            images, caption timestamps, and rendered video files.
          </li>
          <li>
            <strong>Billing and credit records:</strong> purchased credit packs,
            Razorpay order and payment IDs, payment status, timestamps, and an
            append-only credit ledger. We do not store card numbers, UPI PINs,
            or bank credentials.
          </li>
        </ul>
      </section>

      <section>
        <h2>2. How we use your information</h2>
        <ul>
          <li>Authenticate your account and protect access to your videos.</li>
          <li>
            Generate scripts, voiceovers, scene images, captions, and final MP4
            videos that you request.
          </li>
          <li>
            Maintain your credit balance, automatically refund failed video
            renders, and reconcile payments.
          </li>
          <li>Prevent abuse, enforce rate limits, and troubleshoot errors.</li>
        </ul>
      </section>

      <section>
        <h2>3. Service providers</h2>
        <p>
          To run ReelForge, we share only the minimum required data with trusted
          infrastructure and AI providers:
        </p>
        <ul>
          <li>Firebase Authentication (account sign-in and session tokens)</li>
          <li>Neon PostgreSQL (database storage)</li>
          <li>Groq (script and storyboard generation)</li>
          <li>Google Gemini (text-to-speech voiceover generation)</li>
          <li>Cloudflare Workers AI (scene image generation)</li>
          <li>Deepgram (speech-to-text caption timestamps)</li>
          <li>AWS S3 and Remotion Lambda (asset storage and MP4 rendering)</li>
          <li>Razorpay (payment processing)</li>
          <li>Upstash Redis (API rate limiting)</li>
        </ul>
      </section>

      <section>
        <h2>4. Shared links and retention</h2>
        <p>
          Videos you share using a public share link can be viewed by anyone who
          has that link. You can delete completed or failed videos from your
          account at any time. Financial ledger and payment records are retained
          as required for accounting, auditing, and dispute resolution.
        </p>
      </section>

      <section>
        <h2>5. Your choices and contact</h2>
        <p>
          You can update your display name from your account page. To request a
          copy of your data or account deletion, email{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="font-medium text-primary hover:underline"
          >
            {SUPPORT_EMAIL}
          </a>{" "}
          from your registered email address.
        </p>
      </section>
    </LegalPage>
  );
}

