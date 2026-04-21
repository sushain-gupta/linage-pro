import axios from 'axios'

export const API_BASE = `http://${window.location.hostname}:8000`

const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
})

/**
 * Normalize axios errors into a consistent { message, code } shape.
 * No auth handling — lineage-pro backend is local with no authentication.
 */
export function normalizeError(error) {
  if (!error.response) {
    if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
      return { message: 'Request timed out. Please try again.', code: 'TIMEOUT' }
    }
    return {
      message: 'Unable to reach the server. Please check your connection and try again.',
      code: 'NETWORK_ERROR',
    }
  }

  const { status, data } = error.response

  if (status === 400)
    return { message: data?.error || data?.detail || 'Invalid request.', code: 'VALIDATION_ERROR' }
  if (status === 404)
    return { message: data?.error || data?.detail || 'Not found.', code: 'NOT_FOUND' }
  if (status === 422)
    return { message: data?.detail || 'Invalid input — please check your request.', code: 'VALIDATION_ERROR' }
  if (status === 429) {
    const retryAfter = error.response.headers?.['retry-after']
    return {
      message: retryAfter
        ? `Rate limited — try again in ${retryAfter} seconds`
        : 'Too many requests — please wait a moment and try again',
      code: 'RATE_LIMITED',
    }
  }
  if (status >= 500)
    return { message: data?.error || data?.detail || 'Something went wrong on the server.', code: 'SERVER_ERROR' }

  return { message: data?.error || data?.detail || 'Unexpected error.', code: 'UNKNOWN' }
}

export default api
