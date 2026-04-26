/**
 * Returns true if the current browser is Safari (and NOT a Chromium-derived
 * browser whose UA contains "Safari" as a marker — Chrome, Edge, Opera, Brave).
 *
 * Per MDN guidance, UA sniffing is fragile; this helper is used ONLY for the
 * informational "guitar audio limitation on Safari" hint. Treat as a HINT,
 * not a guarantee.
 */
export function isSafari(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  return /^((?!Chrome|Chromium|Edg|OPR|Brave).)*Safari/.test(ua)
}
