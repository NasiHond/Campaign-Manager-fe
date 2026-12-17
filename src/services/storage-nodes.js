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

export async function fetchStorageNodes(campaignId) {
  const accessToken = getAccessToken()
  if (!accessToken) {
    throw new Error('You must be logged in to load storage nodes.')
  }

  if (!campaignId) {
    throw new Error('No campaign was selected for the notes page.')
  }

  const response = await fetch(
    `${API_BASE_URL}/nodes/campaign/${encodeURIComponent(campaignId)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  )

  return parseResponse(response)
}

export async function createStorageNode({ campaignId, parentNodeId = null, name, isFolder, sortOrder = null }) {
  const accessToken = getAccessToken()
  if (!accessToken) {
    throw new Error('You must be logged in to create storage nodes.')
  }

  const response = await fetch(`${API_BASE_URL}/nodes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ campaignId, parentNodeId, name, isFolder, sortOrder }),
  })

  return parseResponse(response)
}

export async function updateStorageNode({ id, name, sortOrder = 0 }) {
  const accessToken = getAccessToken()
  if (!accessToken) {
    throw new Error('You must be logged in to rename storage nodes.')
  }

  const response = await fetch(`${API_BASE_URL}/nodes`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ id, name, sortOrder }),
  })

  return parseResponse(response)
}

export async function updateStorageNodeSortOrder({ id, parentNodeId = null, sortOrder }) {
  const accessToken = getAccessToken()
  if (!accessToken) {
    throw new Error('You must be logged in to reorder storage nodes.')
  }

  const response = await fetch(`${API_BASE_URL}/nodes/sort-order`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ id, parentNodeId, sortOrder }),
  })

  return parseResponse(response)
}

export async function deleteStorageNode(id) {
  const accessToken = getAccessToken()
  if (!accessToken) {
    throw new Error('You must be logged in to delete storage nodes.')
  }

  const response = await fetch(`${API_BASE_URL}/nodes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  })

  return parseResponse(response)
}
