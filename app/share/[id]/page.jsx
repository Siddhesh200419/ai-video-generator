import Link from "next/link";
import { notFound } from "next/navigation";
import { getSharedVideo } from "@/lib/sharedVideo";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Shared video | ReelForge",
  robots: { index: false, follow: false },
};

export default async function SharedVideoPage({ params }) {
  const { id } = await params;
  const video = await getSharedVideo(id);
  if (!video) notFound();

  return (
    <main className="min-h-screen bg-background text-foreground px-6 py-10">
      <div className="mx-auto flex max-w-lg flex-col items-center gap-6">
        <Link href="/" className="text-sm font-semibold tracking-widest uppercase">ReelForge</Link>
        <h1 className="text-center text-2xl font-semibold break-words max-w-full">
          {video.title || "Shared video"}
        </h1>
        <video
          aria-label={video.title || "Shared video"}
          controls
          playsInline
          preload="metadata"
          src={video.downloadUrl}
          className="aspect-[9/16] w-full max-w-sm rounded-xl bg-black"
        >
          Your browser does not support video playback.
        </video>
        <p className="text-sm text-muted-foreground">Shared with you using ReelForge.</p>
      </div>
    </main>
  );
}
