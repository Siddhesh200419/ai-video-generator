import Link from "next/link";
import { ArrowLeft } from "lucide-react";

const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/refunds", label: "Refunds" },
  { href: "/contact", label: "Contact" },
];

export const SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@reelforge.app";

export default function LegalPage({ title, summary, lastUpdated, children }) {
  return (
    <div className="landing-page min-h-svh">
      <header className="landing-header sticky top-0 z-50">
        <div className="landing-nav-shell flex items-center justify-between">
          <Link
            href="/"
            className="landing-wordmark text-xl font-bold tracking-tight text-foreground"
          >
            ReelForge
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Back to home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-12 md:py-16">
        <div className="mb-10 border-b border-border pb-8">
          <p className="m-0 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            ReelForge Legal
          </p>
          <h1 className="mt-3 mb-3 text-4xl font-semibold tracking-tight md:text-5xl">
            {title}
          </h1>
          <p className="m-0 text-base leading-7 text-muted-foreground">
            {summary}
          </p>
          <p className="mt-3 text-xs text-muted-foreground">
            Last updated: {lastUpdated}
          </p>
        </div>

        <article className="space-y-8 text-sm leading-7 text-foreground/90 [&_h2]:mb-2 [&_h2]:mt-0 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_p]:mt-0 [&_ul]:my-3 [&_ul]:ml-5 [&_ul]:list-disc [&_ul]:space-y-1.5">
          {children}
        </article>
      </main>

      <footer className="border-t border-border px-6 py-8">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
          <span>© {new Date().getFullYear()} ReelForge</span>
          <nav aria-label="Legal navigation" className="flex flex-wrap gap-5">
            {LEGAL_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="transition-colors hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}

