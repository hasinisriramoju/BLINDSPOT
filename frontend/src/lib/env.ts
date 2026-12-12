interface FrontendEnv {
  apiUrl: string
  authRequiredDefault: boolean
}

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (!value) return fallback
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase())
}

export const env: FrontendEnv = {
  apiUrl: (import.meta.env.VITE_API_URL || '/api').trim(),
  authRequiredDefault: parseBool(import.meta.env.VITE_AUTH_REQUIRED, false),
}
