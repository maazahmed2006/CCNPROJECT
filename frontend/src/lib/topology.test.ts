import { describe, expect, it } from 'vitest'
import { CATALOG, sampleTopology } from '../test/fixtures'
import {
  connectDevices,
  createDevice,
  freeInterfaces,
  localIssues,
  nextDeviceName,
  peerOf,
  removeDevices,
  topologyStats,
} from './topology'

const ID_PATTERN = /^[A-Za-z0-9_.:-]+$/

describe('device creation', () => {
  it('picks the next unused name, ignoring case', () => {
    const devices = sampleTopology().devices
    expect(nextDeviceName(devices, 'R')).toBe('R2')
    expect(nextDeviceName(devices, 'PC')).toBe('PC3')
    expect(nextDeviceName([], 'SRV')).toBe('SRV1')
    expect(nextDeviceName([{ ...devices[0], name: 'r1' }], 'R')).toBe('R2')
  })

  it('creates interfaces from the catalog with IDs the backend accepts', () => {
    const device = createDevice(CATALOG[1], [], 'Gilgit')
    expect(device).toMatchObject({ name: 'SW1', type: 'switch', site: 'Gilgit', status: 'online' })
    expect(device.interfaces.map((i) => i.name)).toEqual(['Fa0/1', 'Fa0/2', 'Gi0/1'])
    for (const id of [device.id, ...device.interfaces.map((i) => i.id)]) expect(id).toMatch(ID_PATTERN)
    expect(new Set(device.interfaces.map((i) => i.id)).size).toBe(3)
  })
})

describe('connecting devices', () => {
  it('uses the first free interface on each side', () => {
    const topology = sampleTopology()
    topology.links = topology.links.filter((l) => l.id !== 'l3') // frees sw1 Fa0/2
    const result = connectDevices(topology, 'r1', 'sw1')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.link.a).toEqual({ device_id: 'r1', interface_id: 'r1-gi1' })
    expect(result.link.b).toEqual({ device_id: 'sw1', interface_id: 'sw1-fa2' })
    expect(result.link.status).toBe('up')
    expect(result.link.id).toMatch(ID_PATTERN)
  })

  it('reports when a device has no free interfaces', () => {
    expect(connectDevices(sampleTopology(), 'r1', 'sw1')).toEqual({ ok: false, reason: 'SW1 has no free interfaces.' })
    expect(connectDevices(sampleTopology(), 'r1', 'pc1')).toEqual({ ok: false, reason: 'PC1 has no free interfaces.' })
  })

  it('refuses self-links and unknown devices', () => {
    expect(connectDevices(sampleTopology(), 'r1', 'r1').ok).toBe(false)
    expect(connectDevices(sampleTopology(), 'r1', 'ghost').ok).toBe(false)
  })

  it('lists free interfaces and link peers', () => {
    const topology = sampleTopology()
    expect(freeInterfaces(topology.devices[0], topology.links).map((i) => i.id)).toEqual(['r1-gi1'])
    expect(peerOf(topology.links[0], 'sw1')).toEqual({ device_id: 'r1', interface_id: 'r1-gi0' })
    expect(peerOf(topology.links[0], 'pc1')).toBeNull()
  })
})

describe('removing devices', () => {
  it('also removes attached links and layout entries', () => {
    const next = removeDevices(sampleTopology(), new Set(['sw1']))
    expect(next.devices.map((d) => d.id)).toEqual(['r1', 'pc1', 'pc2'])
    expect(next.links).toEqual([])
    expect(next.layout.sw1).toBeUndefined()
  })
})

describe('local checks and stats', () => {
  it('finds duplicate and blank device names', () => {
    const topology = sampleTopology()
    topology.devices[3].name = 'pc1'
    topology.devices[1].name = '  '
    expect(localIssues(topology).map((i) => [i.code, i.entityId])).toEqual([
      ['blank_device_name', 'sw1'],
      ['duplicate_device_name', 'pc2'],
    ])
  })

  it('counts devices, states and sites', () => {
    expect(topologyStats(sampleTopology())).toEqual({
      devicesByType: { router: 1, switch: 1, pc: 2, server: 0 },
      online: 3,
      offline: 1,
      linksUp: 2,
      linksDown: 1,
      sites: ['Islamabad'],
    })
  })
})
