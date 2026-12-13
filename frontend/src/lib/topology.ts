// Pure helpers for editing a Topology. No React, no store, no network.

import type { Device, DeviceTemplate, Interface, Link, LinkEndpoint, Topology } from '../types/topology'

export function shortId(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 10)
}

/** Next free name such as R1, R2... for the template's prefix (case-insensitive). */
export function nextDeviceName(devices: Device[], prefix: string): string {
  const taken = new Set(devices.map((d) => d.name.toLowerCase()))
  for (let n = 1; ; n++) {
    const candidate = `${prefix}${n}`
    if (!taken.has(candidate.toLowerCase())) return candidate
  }
}

export function createDevice(template: DeviceTemplate, existing: Device[], site: string | null): Device {
  const id = `${template.type}-${shortId()}`
  const isSwitch = template.type === 'switch'
  return {
    id,
    name: nextDeviceName(existing, template.name_prefix),
    type: template.type,
    site,
    status: 'online',
    // Switch ports start as access ports in VLAN 1, like a factory-default switch.
    interfaces: template.interface_names.map<Interface>((name, i) =>
      isSwitch ? { id: `${id}-if${i}`, name, mode: 'access', access_vlan: 1 } : { id: `${id}-if${i}`, name },
    ),
    ...(isSwitch ? { vlans: [{ id: 1, name: 'default' }] } : {}),
  }
}

/** Map of interface ID to the link that uses it. */
export function interfaceUsage(links: Link[]): Map<string, Link> {
  const usage = new Map<string, Link>()
  for (const link of links) {
    usage.set(link.a.interface_id, link)
    usage.set(link.b.interface_id, link)
  }
  return usage
}

export function freeInterfaces(device: Device, links: Link[]): Interface[] {
  const usage = interfaceUsage(links)
  return device.interfaces.filter((i) => !usage.has(i.id))
}

/** The far end of a link as seen from one device, or null if the device is not on the link. */
export function peerOf(link: Link, deviceId: string): LinkEndpoint | null {
  if (link.a.device_id === deviceId) return link.b
  if (link.b.device_id === deviceId) return link.a
  return null
}

export type ConnectResult = { ok: true; link: Link } | { ok: false; reason: string }

/** Builds a link between the first free interfaces of two devices. */
export function connectDevices(topology: Topology, sourceId: string, targetId: string): ConnectResult {
  if (sourceId === targetId) return { ok: false, reason: 'A device cannot be linked to itself.' }
  const source = topology.devices.find((d) => d.id === sourceId)
  const target = topology.devices.find((d) => d.id === targetId)
  if (!source || !target) return { ok: false, reason: 'Both devices must exist.' }

  const sourceFree = freeInterfaces(source, topology.links)[0]
  if (!sourceFree) return { ok: false, reason: `${source.name} has no free interfaces.` }
  const targetFree = freeInterfaces(target, topology.links)[0]
  if (!targetFree) return { ok: false, reason: `${target.name} has no free interfaces.` }

  return {
    ok: true,
    link: {
      id: `link-${shortId()}`,
      a: { device_id: source.id, interface_id: sourceFree.id },
      b: { device_id: target.id, interface_id: targetFree.id },
      status: 'up',
    },
  }
}

/** Removes devices and every link attached to them. */
export function removeDevices(topology: Topology, ids: Set<string>): Topology {
  const layout = { ...topology.layout }
  for (const id of ids) delete layout[id]
  return {
    ...topology,
    devices: topology.devices.filter((d) => !ids.has(d.id)),
    links: topology.links.filter((l) => !ids.has(l.a.device_id) && !ids.has(l.b.device_id)),
    layout,
  }
}

export interface LocalIssue {
  code: string
  message: string
  entityId: string
}

/**
 * Checks the editor can catch before saving. The backend runs the full
 * validation on save and remains authoritative.
 */
export function localIssues(topology: Topology): LocalIssue[] {
  const issues: LocalIssue[] = []
  const seen = new Map<string, string>()
  for (const device of topology.devices) {
    const key = device.name.trim().toLowerCase()
    if (!key) {
      issues.push({ code: 'blank_device_name', message: 'A device has an empty name.', entityId: device.id })
      continue
    }
    if (seen.has(key)) {
      issues.push({
        code: 'duplicate_device_name',
        message: `Device name "${device.name}" is used more than once.`,
        entityId: device.id,
      })
    }
    seen.set(key, device.id)
  }
  return issues
}

export interface TopologyStats {
  devicesByType: Record<Device['type'], number>
  online: number
  offline: number
  linksUp: number
  linksDown: number
  sites: string[]
}

export function topologyStats(topology: Topology): TopologyStats {
  const devicesByType = { router: 0, switch: 0, pc: 0, server: 0 }
  let online = 0
  const sites = new Set<string>()
  for (const d of topology.devices) {
    devicesByType[d.type]++
    if (d.status !== 'offline') online++
    if (d.site) sites.add(d.site)
  }
  const linksUp = topology.links.filter((l) => l.status !== 'down').length
  return {
    devicesByType,
    online,
    offline: topology.devices.length - online,
    linksUp,
    linksDown: topology.links.length - linksUp,
    sites: [...sites].sort(),
  }
}
