import { describe, expect, it } from 'vitest'
import { sampleTopology } from '../test/fixtures'
import { buildTopology, gridPosition, toFlowEdges, toFlowNodes } from './flow'

describe('topology <-> React Flow mapping', () => {
  it('maps devices to nodes and links to edges by ID only', () => {
    const topology = sampleTopology()
    const nodes = toFlowNodes(topology)
    const edges = toFlowEdges(topology)

    expect(nodes.map((n) => n.id)).toEqual(['r1', 'sw1', 'pc1', 'pc2'])
    expect(nodes[2]).toMatchObject({ type: 'device', position: { x: -100, y: 300 }, data: { deviceId: 'pc1' } })
    expect(edges[0]).toMatchObject({ id: 'l1', type: 'link', source: 'r1', target: 'sw1', data: { linkId: 'l1' } })
  })

  it('round-trips a topology without losing configuration or layout', () => {
    const topology = sampleTopology()
    expect(buildTopology(topology, toFlowNodes(topology))).toEqual(topology)
  })

  it('writes moved node positions into layout, rounded to whole pixels', () => {
    const topology = sampleTopology()
    const nodes = toFlowNodes(topology).map((n) => (n.id === 'r1' ? { ...n, position: { x: 10.6, y: -4.2 } } : n))
    expect(buildTopology(topology, nodes).layout.r1).toEqual({ x: 11, y: -4 })
  })

  it('places devices without a saved position on a grid', () => {
    const topology = { ...sampleTopology(), layout: {} }
    const nodes = toFlowNodes(topology)
    expect(nodes.map((n) => n.position)).toEqual([0, 1, 2, 3].map(gridPosition))
  })

  it('drops layout entries for nodes that are no longer devices', () => {
    const topology = sampleTopology()
    const nodes = [...toFlowNodes(topology), { id: 'ghost', type: 'device' as const, position: { x: 0, y: 0 }, data: { deviceId: 'ghost' } }]
    expect(Object.keys(buildTopology(topology, nodes).layout)).not.toContain('ghost')
  })
})
