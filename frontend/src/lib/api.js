// Talks to the FastAPI backend. Every request goes through apiFetch so tokens,
// errors and "server unreachable" are handled the same way everywhere.

const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:8000').replace(/\/$/, '')
const TOKEN_KEY = 'rsbi.token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  constructor(message, status, fieldErrors = {}) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors // { fieldName: 'readable message' }
  }
}

let handleUnauthorized = () => {}
export function onUnauthorized(handler) {
  handleUnauthorized = handler
}

// FastAPI returns either { detail: "text" } or { detail: [{ loc, msg }] } for validation.
function parseError(data, status) {
  const detail = data?.detail
  if (typeof detail === 'string') return { message: detail, fieldErrors: {} }
  if (Array.isArray(detail)) {
    const fieldErrors = {}
    for (const item of detail) {
      const field = item.loc?.[item.loc.length - 1]
      if (field) fieldErrors[field] = String(item.msg ?? '').replace(/^Value error, /, '')
    }
    return { message: 'Please fix the highlighted fields.', fieldErrors }
  }
  return { message: `Something went wrong (error ${status}). Please try again.`, fieldErrors: {} }
}

// Sends the request with the token; throws an ApiError with a readable message if it fails.
async function send(path, { method = 'GET', body, formData, signal } = {}) {
  const headers = {}
  const token = tokenStore.get()
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: formData ?? (body !== undefined ? JSON.stringify(body) : undefined),
      signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError(`Can't reach the server at ${API_URL}. Is the backend running?`, 0)
  }

  if (response.ok) return response

  const data = await response.json().catch(() => null)
  if (response.status === 401 && path !== '/auth/login') handleUnauthorized()
  const { message, fieldErrors } = parseError(data, response.status)
  throw new ApiError(message, response.status, fieldErrors)
}

export async function apiFetch(path, options) {
  const response = await send(path, options)
  return response.status === 204 ? null : response.json().catch(() => null)
}

// Downloads a file from the API and saves it under `fileName`.
export async function apiDownload(path, fileName) {
  const response = await send(path)
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Builds "?a=1&b=x&b=y" from an object, skipping empty values.
export function toQuery(params) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    for (const item of [value].flat()) {
      if (item !== undefined && item !== null && item !== '') search.append(key, item)
    }
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}
