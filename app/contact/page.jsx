import Link from "next/link";
import { Clock, CreditCard, Mail } from "lucide-react";
import LegalPage, { SUPPORT_EMAIL } from "../_components/LegalPage";

export const metadata = {
  title: "Contact & Support | ReelForge",
  description: "How to reach ReelForge for billing, refunds, and technical help.",
};

export default function ContactPage() {
  return (
    <LegalPage
      title="Contact & Support"
      summary="Reach out if you run into a rendering issue, have a question about credits or billing, or need help with your account."
      lastUpdated="December 20, 2026"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="mb-3 flex size-9 items-center justify-center rounded-lg bg-accent">
            <Mail aria-hidden="true" className="size-4 text-primary" />
          </div>
          <h2 className="text-base font-semibold">Email support</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-medium text-primary hover:underline"
            >
              {SUPPORT_EMAIL}
            </a>
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="mb-3 flex size-9 items-center justify-center rounded-lg bg-accent">
            <Clock aria-hidden="true" className="size-4 text-primary" />
          </div>
          <h2 className="text-base font-semibold">Response time</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            We typically reply within 1–2 business days (Monday to Friday, IST).
          </p>
        </div>
      </div>

      <section className="rounded-xl border border-border bg-card p-6">
        <div className="mb-2 flex items-center gap-2">
          <CreditCard aria-hidden="true" className="size-4 text-primary" />
          <h2 className="!text-base font-semibold">Billing & refund questions</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Include your registered account email and the purchase date or order
          reference from your{" "}
          <Link href="/billing" className="font-medium text-primary hover:underline">
            Billing page
          </Link>{" "}
          so we can verify your payment faster. For details on failed renders
          and credit pack refunds, see our{" "}
          <Link href="/refunds" className="font-medium text-primary hover:underline">
            Refund &amp; Cancellation Policy
          </Link>
          .
        </p>
      </section>
    </LegalPage>
  );
}

