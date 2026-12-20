"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut, updateProfile } from "firebase/auth";
import { useTheme } from "next-themes";
import toast from "react-hot-toast";
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Coins,
  CreditCard,
  Film,
  Gift,
  Loader2,
  LogOut,
  Monitor,
  Moon,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Video,
  X,
} from "lucide-react";
import { auth } from "@/config/firebaseConfig";
import { useAuthContext } from "@/app/provider";
import { useCreationContext } from "@/_context/CreationContext";
import { authedFetch } from "@/lib/authedFetch";
import { getCreditPack } from "@/lib/creditPolicy";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const MEMBER_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
});

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const ACTIVITY_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const formatDate = (value, formatter = SHORT_DATE_FORMATTER) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : formatter.format(date);
};

const formatMoney = (amountMinor, currency = "INR") => {
  const locale = currency === "INR" ? "en-IN" : "en-US";
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amountMinor / 100);
  } catch {
    return `${currency} ${(amountMinor / 100).toFixed(0)}`;
  }
};

const formatLanguage = (lang) => {
  const normalized = (lang || "english").toLowerCase();
  if (normalized === "hindi") return { label: "Hindi", flag: "🇮🇳" };
  if (normalized === "marathi") return { label: "Marathi", flag: "🇮🇳" };
  if (normalized === "english") return { label: "English", flag: "🇬🇧" };
  return {
    label: normalized.charAt(0).toUpperCase() + normalized.slice(1),
    flag: "🌐",
  };
};

const formatStyleName = (style) => {
  const raw = (style || "Other").trim();
  if (!raw) return "Other";
  if (raw === raw.toUpperCase()) return raw;
  return raw.charAt(0).toUpperCase() + raw.slice(1);
};

const cleanVideoTitle = (title) => {
  const trimmed = (title || "").trim();
  if (trimmed && trimmed !== "w" && trimmed !== "W") return trimmed;
  return "Untitled Short";
};

const getSignInLabel = (providerId) => {
  if (providerId === "google.com") return "Google";
  if (providerId === "password") return "Email";
  return null;
};

const getActivityMeta = (item) => {
  switch (item.reason) {
    case "purchase": {
      const pack = getCreditPack(item.packId);
      return {
        label: pack ? `${pack.label} pack purchase` : "Credit pack purchase",
        icon: CreditCard,
        iconClass: "bg-accent text-primary",
      };
    }
    case "welcome_grant":
      return {
        label: "Welcome credits",
        icon: Gift,
        iconClass: "bg-accent text-primary",
      };
    case "opening_balance":
      return {
        label: "Opening balance",
        icon: Coins,
        iconClass: "bg-accent text-primary",
      };
    case "video_refund":
      return {
        label: item.videoTitle
          ? `Refund · ${cleanVideoTitle(item.videoTitle)}`
          : "Refund (failed render)",
        icon: RotateCcw,
        iconClass: "bg-secondary text-foreground",
      };
    case "video_spend":
    default:
      return {
        label: item.videoTitle
          ? cleanVideoTitle(item.videoTitle)
          : "Video generated (deleted)",
        icon: Film,
        iconClass: "bg-muted text-muted-foreground",
      };
  }
};

function AccountSkeleton() {
  return (
    <div className="flex flex-col gap-6 animate-pulse">
      <div className="rounded-xl border border-border bg-card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="size-16 rounded-full bg-muted" />
            <div className="space-y-2.5">
              <div className="h-5 w-44 rounded bg-muted" />
              <div className="h-4 w-56 rounded bg-muted/70" />
              <div className="h-3 w-36 rounded bg-muted/60" />
            </div>
          </div>
          <div className="h-9 w-24 rounded-xl bg-muted" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border bg-card p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-24 rounded bg-muted" />
              <div className="size-8 rounded-lg bg-muted" />
            </div>
            <div className="h-8 w-16 rounded bg-muted" />
            <div className="h-3 w-28 rounded bg-muted/60" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border bg-card p-6 space-y-4"
          >
            <div className="h-5 w-36 rounded bg-muted" />
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((__, j) => (
                <div key={j} className="h-10 w-full rounded-lg bg-muted/60" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const THEME_OPTIONS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export default function AccountOverview() {
  const router = useRouter();
  const { user, setUser, credits } = useAuthContext();
  const { resetFormData } = useCreationContext();
  const { theme, setTheme } = useTheme();

  const [mounted, setMounted] = useState(false);
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [providerLabel, setProviderLabel] = useState(null);

  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const userId = user?.id || null;
  const authResolved = user !== undefined;

  useEffect(() => {
    setMounted(true);
    const providerId = auth.currentUser?.providerData?.[0]?.providerId;
    setProviderLabel(getSignInLabel(providerId));
  }, [userId]);

  const fetchAccount = useCallback(async () => {
    if (!userId) {
      if (authResolved) setLoading(false);
      return;
    }
    setLoading(true);
    setError(false);
    try {
      const response = await authedFetch("/api/v1/users/me", {
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Unable to load account details");
      const data = await response.json();
      setAccount(data);
    } catch (err) {
      console.error("Error fetching account:", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [userId, authResolved]);

  useEffect(() => {
    fetchAccount();
  }, [fetchAccount]);

  const startEditingName = () => {
    setDraftName(account?.profile?.name || user?.name || "");
    setEditingName(true);
  };

  const cancelEditingName = () => {
    setEditingName(false);
    setDraftName("");
  };

  const handleSaveName = async (event) => {
    event.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed) {
      toast.error("Display name cannot be empty.");
      return;
    }
    setSavingName(true);
    try {
      const response = await authedFetch("/api/v1/users/me", {
        method: "PATCH",
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || "Failed to update display name");
      }

      if (auth.currentUser) {
        updateProfile(auth.currentUser, { displayName: data.name }).catch(
          () => {},
        );
      }

      setAccount((prev) =>
        prev ? { ...prev, profile: { ...prev.profile, name: data.name } } : prev,
      );
      setUser?.((prev) => (prev ? { ...prev, name: data.name } : prev));
      setEditingName(false);
      toast.success("Display name updated");
    } catch (err) {
      toast.error(err.message || "Failed to update display name");
    } finally {
      setSavingName(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut(auth);
      toast.success("Logged out successfully");
      router.push("/");
    } catch (err) {
      toast.error(err.message || "Failed to log out");
      setLoggingOut(false);
    }
  };

  if (user === undefined || (loading && !account)) {
    return <AccountSkeleton />;
  }

  const profile = account?.profile || user;
  const stats = account?.stats || {
    totalVideos: 0,
    completedVideos: 0,
    renderingVideos: 0,
    failedVideos: 0,
    videosLast30Days: 0,
    lastVideoAt: null,
    creditsSpent: 0,
    creditsRefunded: 0,
    netCreditsSpent: 0,
    creditsPurchased: 0,
    paymentsByCurrency: [],
  };
  const byLanguage = Array.isArray(account?.byLanguage) ? account.byLanguage : [];
  const byStyle = Array.isArray(account?.byStyle) ? account.byStyle : [];
  const recentActivity = Array.isArray(account?.recentActivity)
    ? account.recentActivity
    : [];

  const displayName = profile?.name || "User";
  const initials = displayName.slice(0, 2).toUpperCase() || "RF";
  const availableCredits =
    typeof credits === "number"
      ? credits
      : typeof profile?.credits === "number"
        ? profile.credits
        : null;

  const totalVideos = stats.totalVideos;
  const completionRate =
    totalVideos > 0 ? Math.round((stats.completedVideos / totalVideos) * 100) : 0;

  const readySubtext = (() => {
    if (totalVideos === 0) return "Ready for download";
    const parts = [];
    if (stats.renderingVideos > 0) parts.push(`${stats.renderingVideos} rendering`);
    if (stats.failedVideos > 0) parts.push(`${stats.failedVideos} failed`);
    if (parts.length > 0) return parts.join(" · ");
    return `${completionRate}% completion rate`;
  })();

  const spentSubtext = (() => {
    if (stats.creditsRefunded > 0) {
      return `${stats.creditsSpent} used · ${stats.creditsRefunded} refunded`;
    }
    if (stats.creditsPurchased > 0) {
      return `${stats.creditsPurchased} purchased total`;
    }
    return "Net video usage";
  })();

  const paidSummary = stats.paymentsByCurrency
    .filter((entry) => entry.paidOrders > 0)
    .map(
      (entry) =>
        `${formatMoney(entry.totalPaidMinor, entry.currency)} across ${entry.paidOrders} ${
          entry.paidOrders === 1 ? "order" : "orders"
        }`,
    )
    .join(" · ");

  const maxLanguageCount = Math.max(1, ...byLanguage.map((item) => item.count));
  const maxStyleCount = Math.max(1, ...byStyle.map((item) => item.count));

  return (
    <div className="flex flex-col gap-6">
      {/* Error notice (non-blocking if basic profile is present) */}
      {(error || !user?.id) && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3"
        >
          <div className="flex min-w-0 items-center gap-3">
            <RefreshCw
              aria-hidden="true"
              className="size-5 shrink-0 text-destructive"
            />
            <p className="m-0 text-sm font-semibold text-foreground">
              We couldn’t load your video stats and credit activity.
            </p>
          </div>
          {user?.id && (
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 gap-1.5 shadow-none"
              onClick={fetchAccount}
            >
              <RefreshCw className="size-3.5" />
              Retry
            </Button>
          )}
        </div>
      )}

      {/* Profile Overview */}
      <Card className="gap-0 rounded-xl border-border bg-card p-6 shadow-none">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            {profile?.pictureURL ? (
              <div className="relative size-16 shrink-0 overflow-hidden rounded-full ring-2 ring-border">
                <Image
                  src={profile.pictureURL}
                  alt={displayName}
                  fill
                  className="object-cover"
                />
              </div>
            ) : (
              <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-semibold text-primary-foreground">
                {initials}
              </div>
            )}

            <div className="min-w-0 flex-1">
              {editingName ? (
                <form
                  onSubmit={handleSaveName}
                  className="flex flex-wrap items-center gap-2"
                >
                  <Input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    maxLength={80}
                    autoFocus
                    aria-label="Display name"
                    className="h-9 max-w-xs"
                    disabled={savingName}
                  />
                  <Button
                    type="submit"
                    size="sm"
                    className="gap-1.5 shadow-none"
                    disabled={savingName}
                  >
                    {savingName ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Check className="size-3.5" />
                    )}
                    Save
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={cancelEditingName}
                    disabled={savingName}
                  >
                    <X className="size-3.5" />
                    Cancel
                  </Button>
                </form>
              ) : (
                <div className="flex items-center gap-1.5">
                  <h3 className="m-0 truncate text-xl font-semibold tracking-tight">
                    {displayName}
                  </h3>
                  {user?.id && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
                      onClick={startEditingName}
                      aria-label="Edit display name"
                      title="Edit display name"
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                  )}
                </div>
              )}

              <p className="m-0 mt-0.5 truncate text-sm text-muted-foreground">
                {profile?.email || "—"}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
                {profile?.createdAt && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar aria-hidden="true" className="size-3.5" />
                    Member since {formatDate(profile.createdAt, MEMBER_DATE_FORMATTER)}
                  </span>
                )}
                {providerLabel && (
                  <Badge variant="secondary" className="font-medium">
                    {providerLabel} sign-in
                  </Badge>
                )}
                {stats.lastVideoAt && (
                  <span>Last video {formatDate(stats.lastVideoAt)}</span>
                )}
              </div>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleLogout}
            disabled={loggingOut}
            className="shrink-0 gap-2 self-start shadow-none sm:self-center"
          >
            {loggingOut ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <LogOut className="size-4" />
            )}
            Log out
          </Button>
        </div>
      </Card>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="gap-0 rounded-xl border-border bg-card p-5 shadow-none">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Videos created
            </span>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent">
              <Film aria-hidden="true" className="size-4 text-primary" />
            </span>
          </div>
          <p className="m-0 mt-3 text-3xl font-medium tracking-tight tabular-nums">
            {totalVideos}
          </p>
          <p className="m-0 mt-1 text-xs text-muted-foreground">
            {totalVideos === 0
              ? "No videos yet"
              : `${stats.videosLast30Days} in the last 30 days`}
          </p>
        </Card>

        <Card className="gap-0 rounded-xl border-border bg-card p-5 shadow-none">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Ready to share
            </span>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent">
              <CheckCircle2 aria-hidden="true" className="size-4 text-primary" />
            </span>
          </div>
          <p className="m-0 mt-3 text-3xl font-medium tracking-tight tabular-nums">
            {stats.completedVideos}
          </p>
          <p className="m-0 mt-1 text-xs text-muted-foreground">{readySubtext}</p>
        </Card>

        <Card className="gap-0 rounded-xl border-border bg-card p-5 shadow-none">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Credits available
            </span>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent">
              <Coins aria-hidden="true" className="size-4 text-primary" />
            </span>
          </div>
          <p className="m-0 mt-3 text-3xl font-medium tracking-tight tabular-nums">
            {availableCredits === null ? "—" : availableCredits}
          </p>
          <p className="m-0 mt-1 text-xs text-muted-foreground">
            <Link href="/billing" className="font-medium text-primary hover:underline">
              Manage credits
            </Link>
          </p>
        </Card>

        <Card className="gap-0 rounded-xl border-border bg-card p-5 shadow-none">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Credits spent
            </span>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent">
              <Sparkles aria-hidden="true" className="size-4 text-primary" />
            </span>
          </div>
          <p className="m-0 mt-3 text-3xl font-medium tracking-tight tabular-nums">
            {stats.netCreditsSpent}
          </p>
          <p className="m-0 mt-1 text-xs text-muted-foreground">{spentSubtext}</p>
        </Card>
      </div>

      {/* Video Breakdown & Credit Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Video Breakdown */}
        <Card className="gap-0 rounded-xl border-border bg-card p-6 shadow-none">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h3 className="m-0 text-lg font-semibold tracking-tight">
              Video breakdown
            </h3>
            <Link
              href="/my-videos"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              View all
              <ArrowRight className="size-3.5" />
            </Link>
          </div>

          {totalVideos === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border py-10 px-4 text-center">
              <Video className="size-10 text-muted-foreground opacity-50" />
              <p className="m-0 text-sm font-medium text-muted-foreground">
                Create your first video to see your stats here.
              </p>
              <Link href="/script-step">
                <Button
                  size="sm"
                  className="gap-1.5 shadow-none"
                  onClick={() => resetFormData()}
                >
                  <Plus className="size-4" />
                  Create new video
                </Button>
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {/* Status stacked bar */}
              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>By status</span>
                  <span className="tabular-nums">{totalVideos} total</span>
                </div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  {stats.completedVideos > 0 && (
                    <div
                      className="h-full bg-primary transition-all"
                      style={{
                        width: `${(stats.completedVideos / totalVideos) * 100}%`,
                      }}
                    />
                  )}
                  {stats.renderingVideos > 0 && (
                    <div
                      className="h-full bg-chart-4 transition-all"
                      style={{
                        width: `${(stats.renderingVideos / totalVideos) * 100}%`,
                      }}
                    />
                  )}
                  {stats.failedVideos > 0 && (
                    <div
                      className="h-full bg-destructive/80 transition-all"
                      style={{
                        width: `${(stats.failedVideos / totalVideos) * 100}%`,
                      }}
                    />
                  )}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-primary" />
                    Ready: <strong className="text-foreground tabular-nums">{stats.completedVideos}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-chart-4" />
                    Rendering: <strong className="text-foreground tabular-nums">{stats.renderingVideos}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-destructive/80" />
                    Failed: <strong className="text-foreground tabular-nums">{stats.failedVideos}</strong>
                  </span>
                </div>
              </div>

              {/* Languages */}
              {byLanguage.length > 0 && (
                <div>
                  <p className="m-0 mb-3 text-xs font-medium text-muted-foreground">
                    By language
                  </p>
                  <div className="flex flex-col gap-3">
                    {byLanguage.map((item) => {
                      const meta = formatLanguage(item.language);
                      const pct = (item.count / maxLanguageCount) * 100;
                      return (
                        <div key={item.language} className="space-y-1.5">
                          <div className="flex items-center justify-between text-sm">
                            <span className="inline-flex items-center gap-2 font-medium">
                              <span aria-hidden="true">{meta.flag}</span>
                              {meta.label}
                            </span>
                            <span className="text-xs font-medium text-muted-foreground tabular-nums">
                              {item.count} {item.count === 1 ? "video" : "videos"}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-chart-3 transition-all"
                              style={{ width: `${Math.max(6, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Styles */}
              {byStyle.length > 0 && (
                <div>
                  <p className="m-0 mb-3 text-xs font-medium text-muted-foreground">
                    Top styles
                  </p>
                  <div className="flex flex-col gap-3">
                    {byStyle.map((item) => {
                      const pct = (item.count / maxStyleCount) * 100;
                      return (
                        <div key={item.style} className="space-y-1.5">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium">
                              {formatStyleName(item.style)}
                            </span>
                            <span className="text-xs font-medium text-muted-foreground tabular-nums">
                              {item.count}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-chart-2 transition-all"
                              style={{ width: `${Math.max(6, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Recent Credit Activity */}
        <Card className="gap-0 rounded-xl border-border bg-card p-6 shadow-none">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="m-0 text-lg font-semibold tracking-tight">
              Credit activity
            </h3>
            <Link
              href="/billing"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Billing
              <ArrowRight className="size-3.5" />
            </Link>
          </div>

          {paidSummary && (
            <p className="m-0 mb-4 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
              Total purchased: <span className="font-medium text-foreground">{paidSummary}</span>
            </p>
          )}

          {recentActivity.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border py-10 px-4 text-center">
              <Receipt className="size-10 text-muted-foreground opacity-50" />
              <p className="m-0 text-sm font-medium text-muted-foreground">
                No credit activity yet.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {recentActivity.map((item) => {
                const meta = getActivityMeta(item);
                const Icon = meta.icon;
                const isPositive = item.amount > 0;
                const amountLabel = `${isPositive ? "+" : ""}${item.amount}`;
                const canLinkVideo =
                  Boolean(item.videoId && item.videoTitle) &&
                  (item.reason === "video_spend" || item.reason === "video_refund");

                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${meta.iconClass}`}
                      >
                        <Icon aria-hidden="true" className="size-4" />
                      </span>
                      <div className="min-w-0">
                        {canLinkVideo ? (
                          <Link
                            href={`/play-video/${item.videoId}`}
                            className="block truncate text-sm font-medium hover:text-primary hover:underline"
                          >
                            {meta.label}
                          </Link>
                        ) : (
                          <p className="m-0 truncate text-sm font-medium">
                            {meta.label}
                          </p>
                        )}
                        <p className="m-0 text-xs text-muted-foreground">
                          {formatDate(item.createdAt, ACTIVITY_DATE_FORMATTER)}
                          <span aria-hidden="true"> · </span>
                          <span className="tabular-nums">
                            Balance: {item.balanceAfter}
                          </span>
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-sm font-semibold tabular-nums ${
                        isPositive ? "text-primary" : "text-foreground"
                      }`}
                    >
                      {amountLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Preferences & Quick Links */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="gap-0 rounded-xl border-border bg-card p-6 shadow-none">
          <h3 className="m-0 text-lg font-semibold tracking-tight">Appearance</h3>
          <p className="m-0 mt-1 text-sm text-muted-foreground">
            Choose how ReelForge looks on this device.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon;
              const isActive = mounted && theme === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setTheme(option.value)}
                  className="studio-chip inline-flex items-center gap-2"
                >
                  <Icon aria-hidden="true" className="size-4" />
                  {option.label}
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="gap-0 rounded-xl border-border bg-card p-6 shadow-none">
          <h3 className="m-0 text-lg font-semibold tracking-tight">Quick links</h3>
          <p className="m-0 mt-1 text-sm text-muted-foreground">
            Jump straight into creating, reviewing, or topping up credits.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/script-step">
              <Button
                size="sm"
                className="gap-1.5 shadow-none"
                onClick={() => resetFormData()}
              >
                <Plus className="size-4" />
                Create video
              </Button>
            </Link>
            <Link href="/my-videos">
              <Button variant="outline" size="sm" className="gap-1.5 shadow-none">
                <Video className="size-4" />
                My videos
              </Button>
            </Link>
            <Link href="/billing">
              <Button variant="outline" size="sm" className="gap-1.5 shadow-none">
                <Receipt className="size-4" />
                Billing
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
