import type { EdgeChangeset, NodeChangeset, XYPosition } from '@xyflow/react'
import { create } from 'zustand'
import { buildTopology, toFlowEdges, toFlowNodes, type DeviceNode, type LinkEdge } from '../lib/flow'
import { connectDevices, createDevice, removeDevices, type ConnectResult } from '../lib/topology'
import {
  emptyTopology,
  type Device,
  type DeviceTemplate,
  type DeviceType,
  type Interface,
  type Link,
  type LinkEndpoint,
  type Project,
  type Topology,
} from '../types/topology'

export type Selection = { kind: 'device' | 'link'; id: string } | null

export interface OpenProject {
  id: number
  name: string
  description: string
  updatedAt: string
}

interface Snapshot {
  topology: Topology
  nodes: DeviceNode[]
}

const HISTORY_LIMIT = 50

export interface EditorState {
  catalog: DeviceTemplate[]
  project: OpenProject | null
  /** Devices and links. `layout` is only refreshed from `nodes` when the topology is built for saving. */
  topology: Topology
  nodes: DeviceNode[]
  edges: LinkEdge[]
  selection: Selection
  dirty: boolean
  past: Snapshot[]
  future: Snapshot[]
  newDeviceSite: string | null

  setCatalog: (catalog: DeviceTemplate[]) => void
  setNewDeviceSite: (site: string | null) => void
  openProject: (project: Project) => void
  closeProject: () => void
  markSaved: (project: Project | OpenProject, topology?: Topology) => void
  renameOpenProject: (name: string, description: string) => void
  replaceTopology: (topology: Topology) => void
  currentTopology: () => Topology

  addDevice: (type: DeviceType, position: XYPosition) => Device | null
  updateDevice: (
    id: string,
    patch: Partial<Pick<Device, 'name' | 'site' | 'status' | 'gateway' | 'vlans' | 'acls' | 'dhcp_pools' | 'routing_enabled'>>,
  ) => void
  /** Applies a backend-computed topology with the same devices/links (e.g. after DHCP), keeping canvas positions. */
  applyTopology: (topology: Topology) => void
  updateInterface: (deviceId: string, interfaceId: string, patch: Partial<Omit<Interface, 'id'>>) => void
  deleteDevices: (ids: string[]) => void
  connect: (sourceId: string, targetId: string) => ConnectResult
  updateLink: (id: string, patch: { status?: Link['status']; cost?: number; a?: LinkEndpoint; b?: LinkEndpoint }) => void
  deleteLinks: (ids: string[]) => void
  deleteSelection: () => void

  onNodesChange: (changes: NodeChangeset<DeviceNode>) => void
  onEdgesChange: (changes: EdgeChangeset<LinkEdge>) => void
  setSelection: (selection: Selection) => void
  select: (selection: Selection) => void

  undo: () => void
  redo: () => void
}

function withSelection(nodes: DeviceNode[], edges: LinkEdge[], selection: Selection) {
  return {
    nodes: nodes.map((n) => {
      const selected = selection?.kind === 'device' && selection.id === n.id
      return n.selected === selected ? n : { ...n, selected }
    }),
    edges: edges.map((e) => {
      const selected = selection?.kind === 'link' && selection.id === e.id
      return e.selected === selected ? e : { ...e, selected }
    }),
  }
}

export const useEditorStore = create<EditorState>((set, get) => {
  /** Records the current state for undo, then applies an edit. */
  const commit = (update: Partial<EditorState>) => {
    const { topology, nodes, past } = get()
    set({
      ...update,
      past: [...past, { topology, nodes }].slice(-HISTORY_LIMIT),
      future: [],
      dirty: true,
    })
  }

  const restore = (snapshot: Snapshot) => {
    const { selection } = get()
    const stillExists =
      selection &&
      (selection.kind === 'device'
        ? snapshot.topology.devices.some((d) => d.id === selection.id)
        : snapshot.topology.links.some((l) => l.id === selection.id))
    const nextSelection = stillExists ? selection : null
    return {
      topology: snapshot.topology,
      ...withSelection(snapshot.nodes, toFlowEdges(snapshot.topology), nextSelection),
      selection: nextSelection,
      dirty: true,
    }
  }

  const loadTopology = (topology: Topology) => ({
    topology: { ...topology, layout: {} },
    nodes: toFlowNodes(topology),
    edges: toFlowEdges(topology),
    selection: null,
    past: [],
    future: [],
  })

  return {
    catalog: [],
    project: null,
    topology: emptyTopology(),
    nodes: [],
    edges: [],
    selection: null,
    dirty: false,
    past: [],
    future: [],
    newDeviceSite: null,

    setCatalog: (catalog) => set({ catalog }),
    setNewDeviceSite: (site) => set({ newDeviceSite: site }),

    openProject: (project) =>
      set({
        project: { id: project.id, name: project.name, description: project.description, updatedAt: project.updated_at },
        ...loadTopology(project.topology),
        dirty: false,
      }),

    closeProject: () => set({ project: null, ...loadTopology(emptyTopology()), dirty: false }),

    markSaved: (project, topology) =>
      set({
        project:
          'topology' in project
            ? { id: project.id, name: project.name, description: project.description, updatedAt: project.updated_at }
            : project,
        ...(topology ? { topology: { ...topology, layout: {} } } : {}),
        dirty: false,
      }),

    renameOpenProject: (name, description) => {
      const { project } = get()
      if (project) set({ project: { ...project, name, description } })
    },

    replaceTopology: (topology) => {
      const { topology: current, nodes, past } = get()
      set({
        ...loadTopology(topology),
        past: [...past, { topology: current, nodes }].slice(-HISTORY_LIMIT),
        dirty: true,
      })
    },

    currentTopology: () => buildTopology(get().topology, get().nodes),

    addDevice: (type, position) => {
      const { catalog, topology, nodes, edges, newDeviceSite } = get()
      const template = catalog.find((t) => t.type === type)
      if (!template) return null
      const device = createDevice(template, topology.devices, newDeviceSite)
      const node: DeviceNode = { id: device.id, type: 'device', position, data: { deviceId: device.id } }
      const selection: Selection = { kind: 'device', id: device.id }
      commit({
        topology: { ...topology, devices: [...topology.devices, device] },
        ...withSelection([...nodes, node], edges, selection),
        selection,
      })
      return device
    },

    updateDevice: (id, patch) => {
      const { topology } = get()
      commit({
        topology: { ...topology, devices: topology.devices.map((d) => (d.id === id ? { ...d, ...patch } : d)) },
      })
    },

    applyTopology: (topology) => commit({ topology: { ...topology, layout: {} } }),

    updateInterface: (deviceId, interfaceId, patch) => {
      const { topology } = get()
      commit({
        topology: {
          ...topology,
          devices: topology.devices.map((d) =>
            d.id !== deviceId
              ? d
              : { ...d, interfaces: d.interfaces.map((i) => (i.id === interfaceId ? { ...i, ...patch } : i)) },
          ),
        },
      })
    },

    deleteDevices: (ids) => {
      if (ids.length === 0) return
      const { topology, nodes, selection } = get()
      const idSet = new Set(ids)
      const next = removeDevices(topology, idSet)
      const remainingLinks = new Set(next.links.map((l) => l.id))
      const selectionGone =
        selection && (selection.kind === 'device' ? idSet.has(selection.id) : !remainingLinks.has(selection.id))
      commit({
        topology: next,
        nodes: nodes.filter((n) => !idSet.has(n.id)),
        edges: get().edges.filter((e) => remainingLinks.has(e.id)),
        selection: selectionGone ? null : selection,
      })
    },

    connect: (sourceId, targetId) => {
      const { topology, nodes, edges } = get()
      const result = connectDevices(topology, sourceId, targetId)
      if (result.ok) {
        const selection: Selection = { kind: 'link', id: result.link.id }
        const edge: LinkEdge = {
          id: result.link.id,
          type: 'link',
          source: sourceId,
          target: targetId,
          data: { linkId: result.link.id },
        }
        commit({
          topology: { ...topology, links: [...topology.links, result.link] },
          ...withSelection(nodes, [...edges, edge], selection),
          selection,
        })
      }
      return result
    },

    updateLink: (id, patch) => {
      const { topology } = get()
      commit({
        topology: { ...topology, links: topology.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) },
      })
    },

    deleteLinks: (ids) => {
      if (ids.length === 0) return
      const { topology, edges, selection } = get()
      const idSet = new Set(ids)
      commit({
        topology: { ...topology, links: topology.links.filter((l) => !idSet.has(l.id)) },
        edges: edges.filter((e) => !idSet.has(e.id)),
        selection: selection?.kind === 'link' && idSet.has(selection.id) ? null : selection,
      })
    },

    deleteSelection: () => {
      const { selection } = get()
      if (!selection) return
      if (selection.kind === 'device') get().deleteDevices([selection.id])
      else get().deleteLinks([selection.id])
    },

    onNodesChange: (changes) => {
      const removed = changes.getByType('remove').map((c) => c.id)
      if (removed.length) {
        get().deleteDevices(removed)
        return
      }
      const positions = changes.getByType('position')
      const dragStarted = positions.some((c) => c.dragging === true) && !get().nodes.some((n) => n.dragging)
      if (dragStarted) {
        // One undo step per drag gesture.
        const { topology, nodes, past } = get()
        set({ past: [...past, { topology, nodes }].slice(-HISTORY_LIMIT), future: [] })
      }
      set({
        nodes: changes.applyTo(get().nodes),
        ...(positions.length ? { dirty: true } : {}),
      })
    },

    onEdgesChange: (changes) => {
      const removed = changes.getByType('remove').map((c) => c.id)
      // Removing a node also removes its edges; ignore edges that are already gone.
      const existing = new Set(get().edges.map((e) => e.id))
      const toRemove = removed.filter((id) => existing.has(id))
      if (toRemove.length) {
        get().deleteLinks(toRemove)
        return
      }
      if (removed.length) return
      set({ edges: changes.applyTo(get().edges) })
    },

    setSelection: (selection) => {
      const current = get().selection
      if (current?.kind === selection?.kind && current?.id === selection?.id) return
      set({ selection })
    },

    select: (selection) => {
      const { nodes, edges } = get()
      set({ selection, ...withSelection(nodes, edges, selection) })
    },

    undo: () => {
      const { past, future, topology, nodes } = get()
      const previous = past.at(-1)
      if (!previous) return
      set({ ...restore(previous), past: past.slice(0, -1), future: [{ topology, nodes }, ...future] })
    },

    redo: () => {
      const { past, future, topology, nodes } = get()
      const next = future[0]
      if (!next) return
      set({ ...restore(next), past: [...past, { topology, nodes }], future: future.slice(1) })
    },
  }
})
