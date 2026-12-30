import { useEffect, useState } from 'react'

export function Mark({ size = 30 }: { size?: number }) {
  // Three slates, and the strip where the top one covers the one two rows below: the headlap.
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M1 18h14.2v13H1zM16.800 18H31v13H16.800z" fill="#725f7b" />
      <path d="M8.500 10h15v14h-15z" fill="#46344e" />
      <path d="M1 1h14.200v13H1zM16.800 1H31v13H16.800z" fill="#2b1f33" />
      <path d="M8.500 18h15v6h-15z" fill="#cf6a33" />
    </svg>
  )
}

export const Icon = {
  play: (
    <svg width="17" height="17" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 1.500v13l11.500-6.500z" fill="currentColor" />
    </svg>
  ),
  pause: (
    <svg width="17" height="17" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 2h3.600v12H3zM9.400 2H13v12H9.400z" fill="currentColor" />
    </svg>
  ),
  phone: (
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M5.500 1.800 8 6.300 5.900 8.400c1 2.300 3.400 4.700 5.700 5.700l2.100-2.100 4.500 2.500c-.3 2-1.600 3.700-3.700 3.700C8 18.200 1.800 12 1.800 5.500c0-2.100 1.700-3.400 3.700-3.700z"
        fill="currentColor"
      />
    </svg>
  ),
  check: (
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
      <path d="m3 10.500 4.700 4.700L17 5.500" fill="none" stroke="currentColor" strokeWidth="2.800" />
    </svg>
  ),
  close: (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <path d="m4 4 12 12M16 4 4 16" fill="none" stroke="currentColor" strokeWidth="2.400" />
    </svg>
  ),
  plus: (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 1.500v13M1.500 8h13" fill="none" stroke="currentColor" strokeWidth="2.600" />
    </svg>
  ),
  back: (
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M12.500 3.500 6 10l6.500 6.500" fill="none" stroke="currentColor" strokeWidth="2.600" />
    </svg>
  ),
  again: (
    <svg width="17" height="17" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M3.200 5.200A5.700 5.700 0 1 1 2.300 8.600M3 1.400v4.200h4.200"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.200"
      />
    </svg>
  ),
  next: (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 1.500v13l8-6.500zM11 1.500h3v13h-3z" fill="currentColor" />
    </svg>
  ),
}

/** Words from the address bar that make the demo theirs: ?for=Smith Roofing&owner=Mark&trade=roofing */
export function useGuest() {
  const [g] = useState(() => {
    const p = new URLSearchParams(typeof location === 'object' ? location.search : '')
    const clean = (k: string, n: number) =>
      (p.get(k) || '')
        .replace(/[<>{}[\]\\]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, n)
    return { company: clean('for', 48), owner: clean('owner', 30), phone: clean('phone', 24) }
  })
  return g
}
export const keepGuest = () =>
  typeof location === 'object' && /[?&](for|owner|phone)=/.test(location.search) ? location.search : ''

export const useStill = () => {
  const [still, set] = useState(
    () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)'),
      f = () => set(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return still
}
