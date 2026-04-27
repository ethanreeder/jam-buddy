/**
 * Returns true if the supplied UA looks like Safari (and NOT a Chromium-derived
 * browser whose UA contains "Safari" as a marker — Chrome, Edge, Opera, Brave).
 *
 * Optional `ua` argument is honored verbatim — used by `pickInstrumentManifest`
 * (Plan 05-02 DP-2) to make Safari/MP3 selection deterministically testable
 * without stubbing globals. When omitted, falls back to `navigator.userAgent`.
 *
 * Per MDN guidance, UA sniffing is fragile; this helper is used ONLY for the
 * informational "guitar audio limitation on Safari" hint and the Safari MP3
 * sample-pack fallback. Treat as a HINT, not a guarantee.
 */
export function isSafari(ua?: string): boolean {
  if (ua === undefined) {
    if (typeof navigator === 'undefined') return false
    ua = navigator.userAgent
  }
  return /^((?!Chrome|Chromium|Edg|OPR|Brave).)*Safari/.test(ua)
}
