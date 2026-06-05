import React, { useState } from "react";
import { ShortenForm } from "../features/links/components/ShortenForm";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { QRCodeDisplay } from "../features/qr/components/QRCodeDisplay";
import { useCopyToClipboard } from "../hooks/useCopyToClipboard";
import { SignInButton, SignUpButton, useUser } from "@clerk/clerk-react";

export const LandingPage = () => {
  const { isSignedIn } = useUser();
  const [createdLink, setCreatedLink] = useState<{
    slug: string;
    shortUrl: string;
    originalUrl: string;
  } | null>(null);

  const { copied, copy } = useCopyToClipboard();

  const handleShortenSuccess = (result: typeof createdLink) => {
    setCreatedLink(result);
  };

  const handleReset = () => {
    setCreatedLink(null);
  };

  return (
    <div className="flex flex-col gap-16 py-8 items-center max-w-4xl mx-auto">
      {/* Hero Section */}
      <section className="text-center flex flex-col gap-5 max-w-2xl">
        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-none bg-gradient-to-r from-slate-100 via-indigo-200 to-purple-200 bg-clip-text text-transparent">
          Fast, Trusted, and Smart URL Shortening
        </h1>
        <p className="text-slate-400 text-base md:text-lg max-w-xl mx-auto leading-relaxed">
          Create short, branded links in under a second. Track real-time visitor analytics, generate custom QR codes, and automate with our developer API.
        </p>
      </section>

      {/* Main Interactive Action Card */}
      <section className="w-full">
        {createdLink ? (
          <Card className="glow-purple border-purple-500/10 flex flex-col gap-6 p-8 animate-in fade-in zoom-in-95 duration-300">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-xl font-bold text-slate-100">Your Link is Ready!</h3>
                <p className="text-xs text-slate-400 mt-1 truncate max-w-md">
                  Original: {createdLink.originalUrl}
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={handleReset} className="text-slate-400 hover:text-slate-200 text-xs">
                Create Another
              </Button>
            </div>

            {/* Link Copy Row */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Shortened URL</span>
              <div className="flex flex-col sm:flex-row gap-3 items-stretch">
                <div className="flex-1 bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-3 text-sm font-mono text-indigo-300 select-all truncate flex items-center justify-start">
                  {createdLink.shortUrl}
                </div>
                <Button onClick={() => copy(createdLink.shortUrl)} className="font-bold py-3 px-6 sm:shrink-0">
                  {copied ? "Copied!" : "Copy Link"}
                </Button>
              </div>
            </div>

            {/* Custom QR Code display inside success card */}
            <div className="border-t border-slate-800/80 pt-6">
              <QRCodeDisplay shortUrl={createdLink.shortUrl} slug={createdLink.slug} />
            </div>

            {!isSignedIn && (
              <div className="mt-4 p-4 bg-indigo-500/5 border border-indigo-500/10 rounded-xl text-center flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-left">
                  <h4 className="text-xs font-bold text-slate-200">Want to track visitor statistics?</h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Anonymous links are limited to 5 per day. Sign up to get unlimited links and real-time dashboard tracking.
                  </p>
                </div>
                <SignUpButton>
                  <Button size="sm" className="font-bold text-xs shrink-0 py-2">
                    Sign Up Free
                  </Button>
                </SignUpButton>
              </div>
            )}
          </Card>
        ) : (
          <ShortenForm onSuccess={handleShortenSuccess} />
        )}
      </section>

      {/* Feature grid */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full mt-4">
        <Card className="border-slate-800/60 bg-slate-900/20 p-6 flex flex-col gap-3">
          <div className="w-10 h-10 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-xl flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
            </svg>
          </div>
          <h3 className="text-sm font-bold text-slate-200">Sub-100ms Redirects</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Our edge redirects execute in under 100ms globally, providing a smooth transition while logging visitor counts.
          </p>
        </Card>

        <Card className="border-slate-800/60 bg-slate-900/20 p-6 flex flex-col gap-3">
          <div className="w-10 h-10 bg-purple-500/10 border border-purple-500/20 text-purple-400 rounded-xl flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 14.25v2.25m3-4.5v4.5m3-6.75v6.75m3-9v9M6 20.25h12A2.25 2.25 0 0020.25 18V6A2.25 2.25 0 0018 3.75H6A2.25 2.25 0 003.75 6v12A2.25 2.25 0 006 20.25z" />
            </svg>
          </div>
          <h3 className="text-sm font-bold text-slate-200">Reactive Analytics</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            View detailed stats on country, referrer, OS, device, and browser. Analytics push instantly to your screen.
          </p>
        </Card>

        <Card className="border-slate-800/60 bg-slate-900/20 p-6 flex flex-col gap-3">
          <div className="w-10 h-10 bg-pink-500/10 border border-pink-500/20 text-pink-400 rounded-xl flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
            </svg>
          </div>
          <h3 className="text-sm font-bold text-slate-200">Programmatic API Keys</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Generate secure tokens and shorten URLs directly from scripts or webhooks using our developer-grade endpoints.
          </p>
        </Card>
      </section>
    </div>
  );
};
