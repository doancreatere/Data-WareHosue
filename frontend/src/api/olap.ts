import type {
  CubeListResponse,
  CubeMetadataResponse,
  CubeQueryResponse,
} from '../types/olap'

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/$/, '')

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(errorText || `HTTP ${response.status}`)
  }

  return (await response.json()) as T
}

export function getCubeList() {
  return requestJson<CubeListResponse>('/cube/list')
}

export function getCubeMetadata(cubeName: string) {
  const search = new URLSearchParams({ cubeName })
  return requestJson<CubeMetadataResponse>(`/cube/metadata?${search.toString()}`)
}

export function executeCubeQuery(cubeName: string, mdxQuery: string) {
  const search = new URLSearchParams({ cubeName })
  return requestJson<CubeQueryResponse>(`/cube/query?${search.toString()}`, {
    method: 'POST',
    body: JSON.stringify({ mdxQuery }),
  })
}