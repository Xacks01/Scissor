import React, { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Card } from "../../../components/ui/Card";
import { useUser } from "@clerk/clerk-react";

// Client-side validation matching server-side rules
const shortenSchema = z.object({
  originalUrl: z.string().url("Please enter a valid URL (including http:// or https://)").refine((val) => {
    try {
      const parsed = new URL(val);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
      const host = parsed.hostname.toLowerCase();
      if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return false;
      
      const parts = host.split(".");
      if (parts.length === 4) {
        const p1 = parseInt(parts[0], 10);
        const p2 = parseInt(parts[1], 10);
        if (p1 === 10) return false;
        if (p1 === 172 && p2 >= 16 && p2 <= 31) return false;
        if (p1 === 192 && p2 === 168) return false;
        if (p1 === 127) return false;
        if (p1 === 169 && p2 === 254) return false;
      }
      return true;
    } catch {
      return false;
    }
  }, "URLs pointing to localhost, local network or using invalid protocols are not allowed"),
  customSlug: z.string().optional().refine((val) => {
    if (!val || val.trim() === "") return true;
    return val.length >= 3 && val.length <= 50 && /^[a-zA-Z0-9-]+$/.test(val);
  }, "Custom slug must be 3-50 characters and contain only letters, numbers, and hyphens"),
  expiryPreset: z.enum(["none", "24h", "7d", "30d", "custom"]),
  customExpiryDate: z.string().optional(),
  redirectType: z.enum(["301", "302"]),
});

type ShortenFormValues = z.infer<typeof shortenSchema>;

interface ShortenFormProps {
  onSuccess: (result: { slug: string; shortUrl: string; originalUrl: string }) => void;
}

export const ShortenForm = ({ onSuccess }: ShortenFormProps) => {
  const { isSignedIn } = useUser();
  const createLink = useMutation(api.links.create);
  const [serverError, setServerError] = useState<string | null>(null);
  const [clientIp, setClientIp] = useState<string>("127.0.0.1");

  // Fetch client IP for anonymous user rate limiting
  useEffect(() => {
    const fetchIp = async () => {
      try {
        const res = await fetch("https://api.ipify.org?format=json");
        const data = await res.json();
        if (data.ip) setClientIp(data.ip);
      } catch {
        // Fallback to random identifier to still enforce limits
        let cachedIp = localStorage.getItem("scissor_anon_ip");
        if (!cachedIp) {
          cachedIp = `anon_${Math.random().toString(36).substr(2, 9)}`;
          localStorage.setItem("scissor_anon_ip", cachedIp);
        }
        setClientIp(cachedIp);
      }
    };
    if (!isSignedIn) {
      fetchIp();
    }
  }, [isSignedIn]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ShortenFormValues>({
    resolver: zodResolver(shortenSchema),
    defaultValues: {
      originalUrl: "",
      customSlug: "",
      expiryPreset: "none",
      customExpiryDate: "",
      redirectType: "302",
    },
  });

  const customSlugValue = watch("customSlug");
  const expiryPresetValue = watch("expiryPreset");

  // Custom slug live availability check with debounce
  const [debouncedSlug, setDebouncedSlug] = useState("");
  const [isCheckingSlug, setIsCheckingSlug] = useState(false);

  useEffect(() => {
    if (!customSlugValue || customSlugValue.trim() === "") {
      setDebouncedSlug("");
      setIsCheckingSlug(false);
      return;
    }

    setIsCheckingSlug(true);
    const handler = setTimeout(() => {
      setDebouncedSlug(customSlugValue.trim());
      setIsCheckingSlug(false);
    }, 400);

    return () => clearTimeout(handler);
  }, [customSlugValue]);

  // Call availability checking query on Convex
  const slugAvailability = useQuery(
    api.links.checkSlugAvailability,
    debouncedSlug && debouncedSlug.length >= 3 ? { slug: debouncedSlug } : "skip"
  );

  const onSubmit = async (values: ShortenFormValues) => {
    setServerError(null);
    try {
      // Expiration calculations
      let expiresAt: number | undefined = undefined;
      const now = Date.now();

      if (values.expiryPreset === "24h") {
        expiresAt = now + 24 * 60 * 60 * 1000;
      } else if (values.expiryPreset === "7d") {
        expiresAt = now + 7 * 24 * 60 * 60 * 1000;
      } else if (values.expiryPreset === "30d") {
        expiresAt = now + 30 * 24 * 60 * 60 * 1000;
      } else if (values.expiryPreset === "custom" && values.customExpiryDate) {
        expiresAt = new Date(values.customExpiryDate).getTime();
        if (expiresAt <= now) {
          setServerError("Expiration date must be in the future.");
          return;
        }
      }

      const result = await createLink({
        originalUrl: values.originalUrl.trim(),
        customSlug: values.customSlug?.trim() || undefined,
        expiresAt,
        redirectType: values.redirectType,
        clientIp: clientIp,
      });

      // Construct absolute short url
      const absoluteShortUrl = `${window.location.origin}${result.shortUrl}`;

      onSuccess({
        slug: result.slug,
        shortUrl: absoluteShortUrl,
        originalUrl: result.originalUrl,
      });

      // Reset URL form field
      setValue("originalUrl", "");
      setValue("customSlug", "");
      setValue("expiryPreset", "none");
    } catch (e: any) {
      setServerError(e.message || "Something went wrong. Please try again.");
    }
  };

  return (
    <Card className="glow-indigo border-indigo-500/10">
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
        <div>
          <h2 className="text-xl font-bold text-slate-100">Shorten a Long URL</h2>
          <p className="text-slate-400 text-xs mt-1">
            Paste your destination URL and generate a fast, tracked link in under a second.
          </p>
        </div>

        {serverError && (
          <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-xl font-medium">
            {serverError}
          </div>
        )}

        {/* Original Destination URL */}
        <Input
          label="Destination URL"
          placeholder="https://example.com/some/very/long/path/name"
          error={errors.originalUrl?.message}
          {...register("originalUrl")}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Custom Slug Input */}
          <div className="flex flex-col gap-1.5">
            <Input
              label="Custom Alias (Optional)"
              placeholder="my-campaign"
              error={errors.customSlug?.message}
              {...register("customSlug")}
            />
            {/* Live slug availability check feedback */}
            {customSlugValue && customSlugValue.length >= 3 && (
              <div className="text-[11px] font-semibold mt-1">
                {isCheckingSlug ? (
                  <span className="text-slate-400">Checking availability...</span>
                ) : slugAvailability === undefined ? (
                  <span className="text-slate-400">Connecting...</span>
                ) : slugAvailability.available ? (
                  <span className="text-emerald-400">✓ Available</span>
                ) : (
                  <span className="text-rose-400">✗ Already Taken ({slugAvailability.reason})</span>
                )}
              </div>
            )}
          </div>

          {/* Redirect Type Selector */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Redirect Type
            </label>
            <select
              className="w-full px-4 py-3 bg-slate-900/60 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500/50 focus:ring-2 focus:ring-indigo-500/25 transition-all"
              {...register("redirectType")}
            >
              <option value="302">302 Temporary (Default - Best for Analytics)</option>
              <option value="301">301 Permanent (SEO Link Juices)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Expiration Preset Selection */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Link Expiry
            </label>
            <select
              className="w-full px-4 py-3 bg-slate-900/60 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500/50 focus:ring-2 focus:ring-indigo-500/25 transition-all"
              {...register("expiryPreset")}
            >
              <option value="none">No Expiration</option>
              <option value="24h">24 Hours</option>
              <option value="7d">7 Days</option>
              <option value="30d">30 Days</option>
              <option value="custom">Custom Date & Time</option>
            </select>
          </div>

          {/* Custom Expiry Date picker */}
          {expiryPresetValue === "custom" && (
            <Input
              label="Custom Expiration Date"
              type="datetime-local"
              error={errors.customExpiryDate?.message}
              {...register("customExpiryDate")}
            />
          )}
        </div>

        <Button
          type="submit"
          isLoading={isSubmitting}
          className="w-full font-bold py-3.5"
        >
          Shorten URL
        </Button>
      </form>
    </Card>
  );
};
