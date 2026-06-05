import * as Sentry from "@sentry/react";
import posthog from "posthog-js";

const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;
const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const POSTHOG_HOST = (import.meta.env.VITE_POSTHOG_HOST as string | undefined) || "https://us.i.posthog.com";

// Initialize observability agents
export function initMonitoring() {
  if (SENTRY_DSN && SENTRY_DSN.trim() !== "") {
    Sentry.init({
      dsn: SENTRY_DSN,
      integrations: [
        Sentry.browserTracingIntegration(),
        Sentry.replayIntegration(),
      ],
      tracesSampleRate: 1.0,
      replaysSessionSampleRate: 0.1,
      replaysOnErrorSampleRate: 1.0,
    });
    console.log("[Monitoring] Sentry tracking initialized successfully.");
  }

  if (POSTHOG_KEY && POSTHOG_KEY.trim() !== "") {
    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      person_profiles: "identified_only",
    });
    console.log("[Monitoring] PostHog events collection initialized successfully.");
  }
}

// Track caught exception/errors
export function trackError(error: Error, context?: any) {
  if (SENTRY_DSN && SENTRY_DSN.trim() !== "") {
    Sentry.captureException(error, { extra: context });
  } else {
    console.error("[Sentry Observability Fallback] Error logged:", error, context);
  }
}

// Track user/platform activity events
export function trackEvent(eventName: string, properties?: any) {
  if (POSTHOG_KEY && POSTHOG_KEY.trim() !== "") {
    posthog.capture(eventName, properties);
  } else {
    console.log(`[PostHog Analytics Fallback] Event: ${eventName}`, properties);
  }
}
