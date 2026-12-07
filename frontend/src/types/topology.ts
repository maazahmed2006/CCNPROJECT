// Mirrors backend/simulator/core/topology.py and backend/app/schemas.
// The backend is the source of truth; keep these in sync with it.

export type DeviceType = 'router' | 'switch' | 'pc' | 'server'
export type DeviceStatus = 'online' | 'offline'
export type LinkStatus = 'up' | 'down'

export type PortMode = 'access' | 'trunk'

export interface Interface {
  id: string
  name: string
  /** CIDR, e.g. "10.20.20.1/24". Routers, PCs and servers only. */
  ip?: string | null
  /** Switch ports only. */
  mode?: PortMode | null
  access_vlan?: number | null
  /** Trunk ports; empty means all VLANs defined on the switch. */
  allowed_vlans?: number[]
}

export interface Vlan {
  id: number
  name: string
}

export interface Device {
  id: string
  name: string
  type: DeviceType
  site: string | null
  status: DeviceStatus
  interfaces: Interface[]
  gateway?: string | null
  vlans?: Vlan[]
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
  cost?: number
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

export interface ConfigIssue {
  severity: 'error' | 'warning'
  code: string
  message: string
  device_id?: string | null
  interface_id?: string | null
  link_id?: string | null
}

export interface SubnetInfo {
  address: string
  network: string
  netmask: string
  prefix: number
  broadcast: string
  first_host: string
  last_host: string
  usable_hosts: number
}

export interface Analysis {
  error_count: number
  warning_count: number
  issues: ConfigIssue[]
  subnets: Record<string, SubnetInfo>
}

export const TOPOLOGY_VERSION = 2

/** Department VLANs from the PakNet addressing plan. */
export const DEPARTMENT_VLANS: Vlan[] = [
  { id: 10, name: 'Police' },
  { id: 20, name: 'Rescue' },
  { id: 30, name: 'Medical' },
  { id: 40, name: 'Administration' },
  { id: 50, name: 'Servers' },
]

export const SITES = ['Islamabad', 'Muzaffarabad', 'Abbottabad', 'Gilgit'] as const

export function emptyTopology(): Topology {
  return { version: TOPOLOGY_VERSION, devices: [], links: [], layout: {} }
}
