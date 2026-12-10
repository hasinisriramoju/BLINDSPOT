import axios from 'axios'
import { env } from '@/lib/env'
import type {
  ApiErrorPayload,
  AuthStatus,
  AuthUser,
  BaselineSummary,
  DashboardResponse,
  Department,
  LoginResponse,
} from '@/types'

const TOKEN_STORAGE_KEY = 'blindspot_access_token'

export function getStoredAuthToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function setStoredAuthToken(token: string | null): void {
  try {
    if (token) {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token)
    } else {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY)
    }
  } catch {
    // Ignore storage failures in restricted browser environments
  }
}

const api = axios.create({
  baseURL: env.apiUrl,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

let onSessionExpired: (() => void) | null = null

export function setOnSessionExpired(handler: (() => void) | null): void {
  onSessionExpired = handler
}

api.interceptors.request.use((config) => {
  const token = getStoredAuthToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const url = error.config?.url || ''
      if (!url.includes('/auth/login')) {
        setStoredAuthToken(null)
        onSessionExpired?.()
      }
    }
    return Promise.reject(error)
  }
)

export function extractApiError(error: unknown): ApiErrorPayload {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 0
    const data = error.response?.data as Partial<ApiErrorPayload> | undefined
    return {
      detail: data?.detail || error.message || 'Unable to reach server.',
      code: data?.code || 'network_error',
      status,
    }
  }
  return {
    detail: 'An unexpected error occurred.',
    code: 'unknown_error',
    status: 0,
  }
}

export async function fetchDepartments(): Promise<Department[]> {
  const { data } = await api.get<Department[]>('/departments')
  return data
}

export async function fetchBaseline(): Promise<BaselineSummary> {
  const { data } = await api.get<BaselineSummary>('/baseline')
  return data
}

export interface DashboardQueryParams {
  department_id?: string
  start_date?: string
  end_date?: string
}

export async function fetchDashboard(
  params?: DashboardQueryParams
): Promise<DashboardResponse> {
  const { data } = await api.get<DashboardResponse>('/dashboard', { params })
  return data
}

export async function fetchFindingDetail(findingId: string): Promise<{
  finding: import('@/types').Finding
  evidence: import('@/types').EvidenceDetailItem[]
}> {
  const { data } = await api.get(`/findings/${encodeURIComponent(findingId)}`)
  return data
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  const { data } = await api.get<AuthStatus>('/auth/status')
  return data
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const { data } = await api.get<AuthUser>('/auth/me')
  return data
}

export async function loginLeadership(
  email: string,
  password: string
): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>('/auth/login', {
    email,
    password,
  })
  return data
}

export async function loginDemoDirector(): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>('/auth/demo')
  return data
}

export async function refreshLeadershipToken(): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>('/auth/refresh')
  return data
}

export async function logoutLeadership(): Promise<void> {
  await api.post('/auth/logout')
}

export default api
