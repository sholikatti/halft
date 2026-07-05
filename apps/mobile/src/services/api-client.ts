import { Platform } from 'react-native'

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1'
const TOKEN_KEY = '@pacecoach/auth_token'
const EMAIL_KEY = '@pacecoach/user_email'
const FIRST_NAME_KEY = '@pacecoach/user_first_name'

let memoryToken: string | null = null
let memoryEmail: string | null = null
let memoryFirstName: string | null = null

function storageGet(key: string, memoryValue: string | null): string | null {
  if (Platform.OS === 'web') return localStorage.getItem(key)
  return memoryValue
}

function storageSet(key: string, value: string): void {
  if (Platform.OS === 'web') localStorage.setItem(key, value)
}

function storageRemove(key: string): void {
  if (Platform.OS === 'web') localStorage.removeItem(key)
}

let authToken: string | null = null

export async function loadToken(): Promise<string | null> {
  authToken = storageGet(TOKEN_KEY, memoryToken)
  memoryToken = authToken
  return authToken
}

export async function setAuthToken(token: string | null): Promise<void> {
  authToken = token
  memoryToken = token
  if (token) storageSet(TOKEN_KEY, token)
  else storageRemove(TOKEN_KEY)
}

export async function clearToken(): Promise<void> {
  return setAuthToken(null)
}

export function saveUserEmail(email: string): void {
  memoryEmail = email
  storageSet(EMAIL_KEY, email)
}

export function loadUserEmail(): string | null {
  memoryEmail = storageGet(EMAIL_KEY, memoryEmail)
  return memoryEmail
}

export function clearUserEmail(): void {
  memoryEmail = null
  storageRemove(EMAIL_KEY)
}

export function saveUserFirstName(firstName: string | null): void {
  memoryFirstName = firstName
  if (firstName) storageSet(FIRST_NAME_KEY, firstName)
  else storageRemove(FIRST_NAME_KEY)
}

export function loadUserFirstName(): string | null {
  memoryFirstName = storageGet(FIRST_NAME_KEY, memoryFirstName)
  return memoryFirstName
}

export function clearUserFirstName(): void {
  memoryFirstName = null
  storageRemove(FIRST_NAME_KEY)
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  }

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`
  }

  const response = await fetch(`${BASE_URL}${path}`, { ...options, headers })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(body?.error?.message ?? `HTTP ${response.status}`) as Error & {
      code?: string
      status?: number
    }
    error.code = body?.error?.code
    error.status = response.status
    throw error
  }

  return response.json() as Promise<T>
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
}
