import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useEditorStore } from '../../stores/editorStore'
import { CATALOG, sampleTopology } from '../../test/fixtures'
import { Inspector } from './Inspector'

const state = () => useEditorStore.getState()

beforeEach(() => {
  state().closeProject()
  state().setCatalog(CATALOG)
  state().openProject({
    id: 1,
    name: 'Lab',
    description: 'test lab',
    topology: sampleTopology(),
    created_at: '2026-12-07T10:00:00Z',
    updated_at: '2026-12-07T10:00:00Z',
  })
})

describe('Inspector', () => {
  it('shows a topology overview when nothing is selected', () => {
    render(<Inspector />)
    expect(screen.getByText('Lab')).toBeInTheDocument()
    expect(screen.getByText('Routers').previousSibling).toHaveTextContent('1')
    expect(screen.getByText('No problems found.')).toBeInTheDocument()
  })

  it('rejects a duplicate device name and keeps the old one', () => {
    state().select({ kind: 'device', id: 'pc2' })
    render(<Inspector />)
    const input = screen.getByLabelText('Name')
    fireEvent.change(input, { target: { value: 'pc1' } })
    expect(screen.getByText('Another device already uses this name.')).toBeInTheDocument()
    fireEvent.blur(input)
    expect(state().topology.devices.find((d) => d.id === 'pc2')?.name).toBe('PC2')
  })

  it('renames a device on blur and lists its interfaces', () => {
    state().select({ kind: 'device', id: 'sw1' })
    render(<Inspector />)
    expect(screen.getByText('(3/3 in use)')).toBeInTheDocument()
    const input = screen.getByLabelText('Name')
    fireEvent.change(input, { target: { value: '  Core-SW  ' } })
    fireEvent.blur(input)
    expect(state().topology.devices.find((d) => d.id === 'sw1')?.name).toBe('Core-SW')
  })

  it('toggles a link state and deletes the link', async () => {
    state().select({ kind: 'link', id: 'l3' })
    render(<Inspector />)
    fireEvent.click(screen.getByRole('radio', { name: 'Up' }))
    await waitFor(() => expect(state().topology.links.find((l) => l.id === 'l3')?.status).toBe('up'))
    fireEvent.click(screen.getByRole('button', { name: /Delete link/ }))
    expect(state().topology.links.map((l) => l.id)).toEqual(['l1', 'l2'])
    expect(state().selection).toBeNull()
  })

  it('disables interfaces already used by other links', () => {
    state().select({ kind: 'link', id: 'l2' })
    render(<Inspector />)
    const select = screen.getByLabelText('Interface', { selector: '#link-a-iface' }) as HTMLSelectElement
    const options = Object.fromEntries([...select.options].map((o) => [o.value, o.disabled]))
    expect(options).toEqual({ 'sw1-fa1': false, 'sw1-fa2': true, 'sw1-gi1': true })
  })
})
