// Mirrors backend/simulator/core/topology.py and backend/app/schemas.
// The backend is the source of truth; keep these in sync with it.

export type DeviceType = 'router' | 'switch' | 'pc' | 'server'
export type DeviceStatus = 'online' | 'offline'
export type LinkStatus = 'up' | 'down'

export interface Interface {
  id: string
  name: string
}

export interface Device {
  id: string
  name: string
  type: DeviceType
  site: string | null
  status: DeviceStatus
  interfaces: Interface[]
}

export interface LinkEndpoint {
  device_id: string
  interface_id: string
}

export interface Link {
  id: string
  a: LinkEndpoint
  b: LinkEndpoint
  status: LinkStatus
}

export interface Position {
  x: number
  y: number
}

export interface Topology {
  version: number
  devices: Device[]
  links: Link[]
  layout: Record<string, Position>
}

export interface DeviceTemplate {
  type: DeviceType
  label: string
  description: string
  name_prefix: string
  interface_names: string[]
}

export interface ProjectSummary {
  id: number
  name: string
  description: string
  device_count: number
  link_count: number
  created_at: string
  updated_at: string
}

export interface Project {
  id: number
  name: string
  description: string
  topology: Topology
  created_at: string
  updated_at: string
}

export interface Health {
  status: string
  version: string
  database: string
}

export interface ErrorDetail {
  code: string
  message: string
  entity_id?: string | null
  location?: (string | number)[] | null
}

export const TOPOLOGY_VERSION = 1

export const SITES = ['Islamabad', 'Muzaffarabad', 'Abbottabad', 'Gilgit'] as const

export function emptyTopology(): Topology {
  return { version: TOPOLOGY_VERSION, devices: [], links: [], layout: {} }
}
