export type RequestIntent = { fingerprint: string; key: string }

/** Reuse the retry key until the payload changes or the operation succeeds. */
export function requestKeyFor(previous: RequestIntent | null, payload: unknown): RequestIntent {
  const fingerprint = JSON.stringify(payload)
  return previous?.fingerprint === fingerprint ? previous : { fingerprint, key: crypto.randomUUID() }
}
