import type {
  Analysis,
  DeviceTemplate,
  DhcpResult,
  ErrorDetail,
  NetworkStatus,
  PingResult,
  RouteChange,
  RouteEntry,
  ScenarioRun, Health, Project, ProjectSummary, Topology } from '../types/topology'

// Locally the Vite dev server proxies /api to the backend. For a static deployment
// (e.g. Cloudflare Pages) set VITE_API_BASE_URL to the public backend URL at build time.
const BASE = `${(import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')}/api/v1`

/** An error returned by the backend in its standard `{error: {...}}` shape, or a network failure. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: ErrorDetail[]

  constructor(status: number, code: string, message: string, details: ErrorDetail[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'network_error', 'Cannot reach the PakNet backend. Is it running on port 8000?')
  }

  if (response.status === 204) return undefined as T

  const text = await response.text()
  let data: unknown = undefined
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = undefined
    }
  }

  if (!response.ok) {
    const error = (data as { error?: { code?: string; message?: string; details?: ErrorDetail[] } } | undefined)?.error
    throw new ApiError(
      response.status,
      error?.code ?? `http_${response.status}`,
      error?.message ?? `Request failed with status ${response.status}.`,
      error?.details ?? [],
    )
  }
  return data as T
}

export const api = {
  health: () => request<Health>('GET', '/health'),
  deviceTypes: () => request<DeviceTemplate[]>('GET', '/device-types'),
  listProjects: () => request<ProjectSummary[]>('GET', '/projects'),
  getProject: (id: number) => request<Project>('GET', `/projects/${id}`),
  createProject: (name: string, description = '', topology?: Topology) =>
    request<Project>('POST', '/projects', { name, description, ...(topology ? { topology } : {}) }),
  updateProject: (id: number, patch: { name?: string; description?: string }) =>
    request<Project>('PATCH', `/projects/${id}`, patch),
  deleteProject: (id: number) => request<void>('DELETE', `/projects/${id}`),
  getTopology: (id: number) => request<Topology>('GET', `/projects/${id}/topology`),
  saveTopology: (id: number, topology: Topology) => request<Topology>('PUT', `/projects/${id}/topology`, topology),
  analyze: (topology: Topology) => request<Analysis>('POST', '/topology/analyze', topology),
  routes: (topology: Topology) => request<Record<string, RouteEntry[]>>('POST', '/topology/routes', topology),
  ping: (topology: Topology, sourceDeviceId: string, destinationIp: string, ttl = 64) =>
    request<PingResult>('POST', '/simulate/ping', {
      topology,
      source_device_id: sourceDeviceId,
      destination_ip: destinationIp,
      ttl,
    }),
  linkChange: (topology: Topology, linkId: string, status: 'up' | 'down') =>
    request<{ topology: Topology; route_changes: RouteChange[] }>('POST', '/simulate/link-change', {
      topology,
      link_id: linkId,
      status,
    }),
  dhcp: (topology: Topology, deviceId: string) =>
    request<DhcpResult>('POST', '/simulate/dhcp', { topology, device_id: deviceId }),
  status: (topology: Topology) => request<NetworkStatus>('POST', '/topology/status', topology),
  exampleTopology: () => request<Topology>('GET', '/example-topology'),
  scenarios: () => request<{ id: string; title: string; description: string }[]>('GET', '/scenarios'),
  runScenario: (id: string) => request<ScenarioRun>('POST', `/scenarios/${id}/run`),
}
