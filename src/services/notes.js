import { getAccessToken } from './auth.js'

const API_BASE_URL = import.meta.env.DEV ? 'http://localhost:8080/api' : '/api'

async function parseResponse(response) {
  const contentType = response.headers.get('content-type') || ''
  const body = contentType.includes('application/json')
    ? await response.json()
    : await response.text()

  if (!response.ok) {
    const message = typeof body === 'string' ? body : body.message
    throw new Error(message || `Request failed with status ${response.status}`)
  }

  return body
}

export async function fetchNote(storageNodeId) {
  const accessToken = getAccessToken()
  if (!accessToken) {
    throw new Error('You must be logged in to load notes.')
  }

  const response = await fetch(
    `${API_BASE_URL}/notes/${encodeURIComponent(storageNodeId)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  )

  return parseResponse(response)
}
