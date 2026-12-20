import LegalPage, { SUPPORT_EMAIL } from "../_components/LegalPage";

export const metadata = {
  title: "Refund & Cancellation Policy | ReelForge",
  description:
    "How failed video credit refunds and Razorpay credit-pack refunds work on ReelForge.",
};

export default function RefundsPage() {
  return (
    <LegalPage
      title="Refund & Cancellation Policy"
      summary="Clear rules for automatic credit refunds on failed renders and refund requests for purchased credit packs."
      lastUpdated="December 20, 2026"
    >
      <section>
        <h2>1. Automatic credit refunds for failed videos</h2>
        <p>
          When you submit a video generation job, 1 credit is deducted. If the
          job fails during audio, image, caption, or video rendering — or times
          out — your deducted credit is automatically refunded back to your
          balance once. You can verify every charge and refund under Credit
          activity on your Account page.
        </p>
      </section>

      <section>
        <h2>2. Cancellations</h2>
        <p>
          ReelForge uses one-time credit packs, not recurring subscriptions, so
          there is no auto-renewal to cancel. Once a video render starts, it
          cannot be paused or cancelled mid-render.
        </p>
      </section>

      <section>
        <h2>3. Monetary refunds for credit packs</h2>
        <ul>
          <li>
            <strong>Duplicate charges or failed fulfillment:</strong> if you
            were charged and did not receive credits, we will either grant the
            missing credits or issue a full refund within 5–7 business days.
          </li>
          <li>
            <strong>Unused credit packs:</strong> if you purchased a pack by
            mistake and have not used any credits from that pack, contact us
            within 7 days of purchase for a refund review.
          </li>
          <li>
            <strong>Used credits:</strong> credits already spent on completed
            videos are non-refundable, because third-party AI and rendering
            costs have already been incurred.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. How to request a refund</h2>
        <p>
          Email{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="font-medium text-primary hover:underline"
          >
            {SUPPORT_EMAIL}
          </a>{" "}
          with your registered email address, Razorpay order or payment ID (from
          your Billing page), and a short description of the issue. Approved
          refunds are returned to the original payment method within 5–7
          business days, depending on your bank or card issuer.
        </p>
      </section>
    </LegalPage>
  );
}

