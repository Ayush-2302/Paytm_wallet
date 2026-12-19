import Link from "next/link";
import { ArrowLeft, Download, PlayCircle, Smartphone } from "lucide-react";

export default function DemoVideoPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-paytm-navy hover:text-paytm-cyan mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Wallet Dashboard
          </Link>
          <h1 className="paytm-section-heading flex items-center gap-2">
            <PlayCircle className="h-5 w-5 text-paytm-cyan" />
            Paytm Flow — 90-Second Product Walkthrough
          </h1>
          <p className="paytm-caption mt-1">
            Walkthrough of Scenarios A–E, 14-day cash-flow shortage forecasting,
            virtual pockets, merchant classification, and platform console.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/mobile-demo.html"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-paytm-navy hover:bg-muted"
          >
            <Smartphone className="h-3.5 w-3.5 text-paytm-cyan" />
            Mobile Frame View
          </a>
          <a
            href="/Paytm-Flow-90s-Demo.mp4"
            download
            className="paytm-pill-navy text-xs px-4 py-2"
          >
            <Download className="h-3.5 w-3.5" />
            Download MP4
          </a>
        </div>
      </div>

      <div className="paytm-card overflow-hidden p-3 sm:p-4">
        <video
          controls
          playsInline
          preload="metadata"
          className="w-full rounded-xl bg-black aspect-video"
        >
          <source src="/Paytm-Flow-90s-Demo.mp4" type="video/mp4" />
          Your browser does not support HTML5 video playback.
        </video>
      </div>
    </div>
  );
}
