export type ApiMode = 'mock' | 'aws'

export interface ApiRuntimeConfig {
  mode: ApiMode
  region: string
  apiUrl: string
  userPoolId: string
  clientId: string
  cognitoDomain: string
}

export function getApiConfig(): ApiRuntimeConfig {
  const rawMode = String(import.meta.env.VITE_API_MODE ?? 'mock').toLowerCase()
  return {
    mode: rawMode === 'aws' ? 'aws' : 'mock',
    region: String(import.meta.env.VITE_AWS_REGION ?? 'ap-south-1'),
    apiUrl: String(import.meta.env.VITE_API_URL ?? '').replace(/\/$/, ''),
    userPoolId: String(import.meta.env.VITE_COGNITO_USER_POOL_ID ?? ''),
    clientId: String(import.meta.env.VITE_COGNITO_CLIENT_ID ?? ''),
    cognitoDomain: String(import.meta.env.VITE_COGNITO_DOMAIN ?? '').replace(/\/$/, ''),
  }
}

export function isAwsApiEnabled(): boolean {
  const cfg = getApiConfig()
  return cfg.mode === 'aws' && Boolean(cfg.apiUrl)
}
