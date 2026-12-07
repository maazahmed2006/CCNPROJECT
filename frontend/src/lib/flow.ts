// Conversion between the backend Topology and React Flow presentation objects.
// React Flow nodes/edges only carry IDs; all network configuration stays in the Topology.

import type { Edge, Node } from '@xyflow/react'
import type { Position, Topology } from '../types/topology'

export type DeviceNodeData = { deviceId: string }
export type LinkEdgeData = { linkId: string }
export type DeviceNode = Node<DeviceNodeData, 'device'>
export type LinkEdge = Edge<LinkEdgeData, 'link'>

const GRID_COLUMNS = 5
const GRID_X = 220
const GRID_Y = 160

/** Fallback position for devices that have no saved layout entry. */
export function gridPosition(index: number): Position {
  return { x: (index % GRID_COLUMNS) * GRID_X, y: Math.floor(index / GRID_COLUMNS) * GRID_Y }
}

/** Approximate on-canvas footprint of a device card, including spacing. */
export const NODE_FOOTPRINT = { width: 190, height: 100 }

/**
 * Nearest position to `desired` (searching outward in rings) where a new device
 * does not overlap any existing node.
 */
export function findFreePosition(occupied: Position[], desired: Position): Position {
  const { width, height } = NODE_FOOTPRINT
  const overlaps = (p: Position) =>
    occupied.some((o) => Math.abs(o.x - p.x) < width && Math.abs(o.y - p.y) < height)
  if (!overlaps(desired)) return desired
  for (let ring = 1; ring <= 12; ring++) {
    for (let dy = -ring; dy <= ring; dy++) {
      for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue
        const candidate = { x: desired.x + dx * width, y: desired.y + dy * height }
        if (!overlaps(candidate)) return candidate
      }
    }
  }
  return desired
}

export function toFlowNodes(topology: Topology): DeviceNode[] {
  return topology.devices.map((device, index) => ({
    id: device.id,
    type: 'device',
    position: topology.layout[device.id] ?? gridPosition(index),
    data: { deviceId: device.id },
  }))
}

export function toFlowEdges(topology: Topology): LinkEdge[] {
  return topology.links.map((link) => ({
    id: link.id,
    type: 'link',
    source: link.a.device_id,
    target: link.b.device_id,
    data: { linkId: link.id },
  }))
}

export function layoutFromNodes(nodes: DeviceNode[]): Record<string, Position> {
  const layout: Record<string, Position> = {}
  for (const node of nodes) {
    layout[node.id] = { x: Math.round(node.position.x), y: Math.round(node.position.y) }
  }
  return layout
}

/** The topology document that gets saved: configuration plus current canvas positions. */
export function buildTopology(topology: Topology, nodes: DeviceNode[]): Topology {
  const known = new Set(topology.devices.map((d) => d.id))
  return {
    ...topology,
    layout: layoutFromNodes(nodes.filter((n) => known.has(n.id))),
  }
}
