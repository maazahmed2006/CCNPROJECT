import { beforeEach, describe, expect, it } from 'vitest'
import { CATALOG, sampleTopology } from '../test/fixtures'
import type { Project } from '../types/topology'
import { useEditorStore } from './editorStore'

const project = (): Project => ({
  id: 7,
  name: 'Lab',
  description: '',
  topology: sampleTopology(),
  created_at: '2026-12-07T10:00:00Z',
  updated_at: '2026-12-07T10:00:00Z',
})

const state = () => useEditorStore.getState()

beforeEach(() => {
  state().closeProject()
  state().setCatalog(CATALOG)
  state().setNewDeviceSite(null)
})

describe('editor store', () => {
  it('opens a project as a clean, non-dirty state', () => {
    state().openProject(project())
    expect(state().project).toMatchObject({ id: 7, name: 'Lab' })
    expect(state().nodes).toHaveLength(4)
    expect(state().edges).toHaveLength(3)
    expect(state().dirty).toBe(false)
    expect(state().currentTopology()).toEqual(sampleTopology())
  })

  it('adds a device at a position, selects it and marks the editor dirty', () => {
    state().setNewDeviceSite('Gilgit')
    const device = state().addDevice('router', { x: 40, y: 60 })!
    expect(device).toMatchObject({ name: 'R1', site: 'Gilgit' })
    expect(state().selection).toEqual({ kind: 'device', id: device.id })
    expect(state().nodes.find((n) => n.id === device.id)).toMatchObject({ position: { x: 40, y: 60 }, selected: true })
    expect(state().currentTopology().layout[device.id]).toEqual({ x: 40, y: 60 })
    expect(state().dirty).toBe(true)
  })

  it('connects devices and creates a matching edge', () => {
    const r = state().addDevice('router', { x: 0, y: 0 })!
    const pc = state().addDevice('pc', { x: 0, y: 200 })!
    const result = state().connect(r.id, pc.id)
    expect(result.ok).toBe(true)
    expect(state().topology.links).toHaveLength(1)
    expect(state().edges).toHaveLength(1)
    expect(state().edges[0]).toMatchObject({ source: r.id, target: pc.id })

    // The PC has one interface, so a second link fails.
    const r2 = state().addDevice('router', { x: 200, y: 0 })!
    expect(state().connect(r2.id, pc.id)).toEqual({ ok: false, reason: `${pc.name} has no free interfaces.` })
    expect(state().topology.links).toHaveLength(1)
  })

  it('deleting a device removes its links, edges and selection', () => {
    state().openProject(project())
    state().select({ kind: 'link', id: 'l1' })
    state().deleteDevices(['sw1'])
    expect(state().topology.devices.map((d) => d.id)).toEqual(['r1', 'pc1', 'pc2'])
    expect(state().topology.links).toEqual([])
    expect(state().edges).toEqual([])
    expect(state().selection).toBeNull()
  })

  it('updates device and link properties', () => {
    state().openProject(project())
    state().updateDevice('r1', { name: 'ISB-R1', status: 'offline' })
    state().updateLink('l3', { status: 'up' })
    const topology = state().currentTopology()
    expect(topology.devices[0]).toMatchObject({ name: 'ISB-R1', status: 'offline' })
    expect(topology.links[2].status).toBe('up')
  })

  it('undoes and redoes edits', () => {
    state().openProject(project())
    state().updateDevice('r1', { name: 'Core' })
    state().deleteLinks(['l2'])
    expect(state().past).toHaveLength(2)

    state().undo()
    expect(state().topology.links).toHaveLength(3)
    expect(state().edges).toHaveLength(3)
    state().undo()
    expect(state().topology.devices[0].name).toBe('R1')
    state().undo() // nothing left; no-op
    expect(state().topology.devices[0].name).toBe('R1')

    state().redo()
    state().redo()
    expect(state().topology.devices[0].name).toBe('Core')
    expect(state().topology.links).toHaveLength(2)
  })

  it('clears redo history after a new edit', () => {
    state().openProject(project())
    state().updateDevice('r1', { name: 'A' })
    state().undo()
    state().updateDevice('r1', { name: 'B' })
    expect(state().future).toHaveLength(0)
  })

  it('selects an entity and syncs React Flow selected flags', () => {
    state().openProject(project())
    state().select({ kind: 'device', id: 'pc1' })
    expect(state().nodes.filter((n) => n.selected).map((n) => n.id)).toEqual(['pc1'])
    state().select({ kind: 'link', id: 'l2' })
    expect(state().nodes.some((n) => n.selected)).toBe(false)
    expect(state().edges.filter((e) => e.selected).map((e) => e.id)).toEqual(['l2'])
  })

  it('markSaved clears the dirty flag and keeps edits', () => {
    state().openProject(project())
    state().updateDevice('r1', { name: 'Saved' })
    const saved = state().currentTopology()
    state().markSaved({ ...project(), topology: saved, updated_at: '2026-12-07T11:00:00Z' }, saved)
    expect(state().dirty).toBe(false)
    expect(state().project?.updatedAt).toBe('2026-12-07T11:00:00Z')
    expect(state().currentTopology()).toEqual(saved)
  })
})
