/**
 * Privacy-friendly analytics adapter.
 * No-op in local/MVP mode until NEXT_PUBLIC_ANALYTICS_ENABLED=true and a provider is attached.
 */
export type AnalyticsEventName =
  | "score_imported"
  | "sample_opened"
  | "playback_started"
  | "simplification_applied"
  | "fingering_suggested"
  | "chord_detection_run"
  | "piano_roll_edited"
  | "media_modal_opened";

export function trackEvent(
  name: AnalyticsEventName,
  props?: Record<string, string | number | boolean>
): void {
  if (typeof window === "undefined") return;
  if (process.env.NEXT_PUBLIC_ANALYTICS_ENABLED !== "true") return;

  // Hook point for Vercel Analytics / PostHog / Plausible in production
  if (process.env.NODE_ENV === "development") {
    console.debug("[analytics]", name, props ?? {});
  }
}
