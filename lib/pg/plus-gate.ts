export function openPlusGate(feature?: string) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent('pg:plus-required', { detail: { feature } }))
}
