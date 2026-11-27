/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  BASE64, URL OG JWT
 *
 *  ALT SKJER LOKALT. Det er hele grunnen til at verktøyet finnes: de fleste
 *  base64- og JWT-verktøy på nett er skjemaer som sender innholdet til en
 *  tjener, og en JWT er per definisjon noe man ikke skal lime inn på et
 *  tilfeldig nettsted. Ingenting her forlater nettleseren.
 *
 *  Merk også: en JWT dekodes, den verifiseres ikke. Å sjekke signaturen krever
 *  nøkkelen, og en nøkkel man limer inn i en nettleser er en nøkkel man må
 *  bytte. Verktøyet sier det rett ut framfor å antyde at innholdet er ekte.
 * ─────────────────────────────────────────────────────────────────────────────
 */

/* ── Base64 ────────────────────────────────────────────────────────────────
   btoa og atob virker bare på tegn under 256. Norsk tekst har æ, ø og å, og
   emoji har enda høyere kodepunkter — så vi går veien om UTF-8-bytes.        */

export const encodeBase64 = (text: string): string => {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

export const decodeBase64 = (encoded: string): string | null => {
  try {
    // Godta både vanlig base64 og base64url, og manglende utfylling.
    const normalised = encoded.trim().replace(/-/g, '+').replace(/_/g, '/')
    const padded = normalised + '='.repeat((4 - (normalised.length % 4)) % 4)
    const binary = atob(padded)
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}

export const encodeBase64Url = (text: string): string =>
  encodeBase64(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/* ── URL ───────────────────────────────────────────────────────────────────
   encodeURIComponent og encodeURI gjør forskjellige ting, og forskjellen er
   den vanligste kilden til ødelagte lenker: den første koder skråstrek og
   kolon, den andre lar dem stå. Verktøyet viser begge, med forklaring.       */

export const encodeUrlComponent = (text: string): string => encodeURIComponent(text)

export const encodeUrlWhole = (text: string): string => encodeURI(text)

export const decodeUrl = (text: string): string | null => {
  try {
    return decodeURIComponent(text.trim())
  } catch {
    // Ugyldig prosentkoding, for eksempel «%zz».
    return null
  }
}

/** Deler en adresse i bestanddelene sine. Null når det ikke er en adresse. */
export interface UrlParts {
  protocol: string
  host: string
  path: string
  query: { key: string; value: string }[]
  hash: string
}

export const parseUrl = (text: string): UrlParts | null => {
  try {
    const url = new URL(text.trim())
    return {
      protocol: url.protocol.replace(':', ''),
      host: url.host,
      path: url.pathname,
      query: [...url.searchParams.entries()].map(([key, value]) => ({ key, value })),
      hash: url.hash.replace('#', ''),
    }
  } catch {
    return null
  }
}

/* ── JWT ───────────────────────────────────────────────────────────────────  */

export interface JwtParts {
  header: unknown
  payload: unknown
  /** Signaturen som base64url. Den vises, men den kontrolleres ikke. */
  signature: string
  /** Utløpstidspunkt fra `exp`, i millisekunder. */
  expiresAt: number | null
  /** Gyldig fra, fra `nbf` eller `iat`. */
  issuedAt: number | null
}

const parseJson = (text: string): unknown => {
  const decoded = decodeBase64(text)
  if (decoded === null) return null
  try {
    return JSON.parse(decoded)
  } catch {
    return null
  }
}

const claimSeconds = (payload: unknown, key: string): number | null => {
  if (typeof payload !== 'object' || payload === null) return null
  const value = (payload as Record<string, unknown>)[key]
  return typeof value === 'number' && Number.isFinite(value) ? value * 1000 : null
}

export const decodeJwt = (token: string): JwtParts | null => {
  const parts = token.trim().split('.')
  if (parts.length < 2) return null

  const header = parseJson(parts[0]!)
  const payload = parseJson(parts[1]!)
  if (header === null || payload === null) return null

  return {
    header,
    payload,
    signature: parts[2] ?? '',
    expiresAt: claimSeconds(payload, 'exp'),
    issuedAt: claimSeconds(payload, 'nbf') ?? claimSeconds(payload, 'iat'),
  }
}

export type JwtStatus = 'valid-window' | 'expired' | 'not-yet' | 'unknown'

/**
 * Er token innenfor tidsvinduet sitt?
 *
 * «valid-window» betyr *bare* at klokka er innenfor exp og nbf. Det sier
 * ingenting om signaturen, og navnet er valgt for å ikke antyde noe annet.
 */
export const jwtStatus = (parts: JwtParts, now: number): JwtStatus => {
  if (parts.expiresAt !== null && now > parts.expiresAt) return 'expired'
  if (parts.issuedAt !== null && now < parts.issuedAt) return 'not-yet'
  if (parts.expiresAt === null && parts.issuedAt === null) return 'unknown'
  return 'valid-window'
}
