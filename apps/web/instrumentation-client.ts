import * as Sentry from "@sentry/nextjs";
import posthog from "posthog-js";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? "development",
    tracesSampleRate: 0.2,
  });
}

const phKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
if (phKey) {
  posthog.init(phKey, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
    defaults: "2025-11-30",
    capture_pageview: "history_change",
    person_profiles: "identified_only",
    // Sin grabación de sesiones por ahora (datos de clientes y talleres)
    disable_session_recording: true,
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
