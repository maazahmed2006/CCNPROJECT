import type { DeviceTemplate, Topology } from '../types/topology'

export const CATALOG: DeviceTemplate[] = [
  { type: 'router', label: 'Router', description: '', name_prefix: 'R', interface_names: ['Gi0/0', 'Gi0/1'] },
  { type: 'switch', label: 'Switch', description: '', name_prefix: 'SW', interface_names: ['Fa0/1', 'Fa0/2', 'Gi0/1'] },
  { type: 'pc', label: 'PC', description: '', name_prefix: 'PC', interface_names: ['eth0'] },
  { type: 'server', label: 'Server', description: '', name_prefix: 'SRV', interface_names: ['eth0', 'eth1'] },
]

/** Same shape as backend/tests/conftest.py make_topology(). */
export function sampleTopology(): Topology {
  return {
    version: 1,
    devices: [
      {
        id: 'r1',
        name: 'R1',
        type: 'router',
        site: 'Islamabad',
        status: 'online',
        interfaces: [
          { id: 'r1-gi0', name: 'Gi0/0' },
          { id: 'r1-gi1', name: 'Gi0/1' },
        ],
      },
      {
        id: 'sw1',
        name: 'SW1',
        type: 'switch',
        site: null,
        status: 'online',
        interfaces: [
          { id: 'sw1-fa1', name: 'Fa0/1' },
          { id: 'sw1-fa2', name: 'Fa0/2' },
          { id: 'sw1-gi1', name: 'Gi0/1' },
        ],
      },
      { id: 'pc1', name: 'PC1', type: 'pc', site: null, status: 'online', interfaces: [{ id: 'pc1-eth0', name: 'eth0' }] },
      { id: 'pc2', name: 'PC2', type: 'pc', site: null, status: 'offline', interfaces: [{ id: 'pc2-eth0', name: 'eth0' }] },
    ],
    links: [
      { id: 'l1', a: { device_id: 'r1', interface_id: 'r1-gi0' }, b: { device_id: 'sw1', interface_id: 'sw1-gi1' }, status: 'up' },
      { id: 'l2', a: { device_id: 'sw1', interface_id: 'sw1-fa1' }, b: { device_id: 'pc1', interface_id: 'pc1-eth0' }, status: 'up' },
      { id: 'l3', a: { device_id: 'sw1', interface_id: 'sw1-fa2' }, b: { device_id: 'pc2', interface_id: 'pc2-eth0' }, status: 'down' },
    ],
    layout: { r1: { x: 0, y: 0 }, sw1: { x: 0, y: 150 }, pc1: { x: -100, y: 300 }, pc2: { x: 100, y: 300 } },
  }
}
