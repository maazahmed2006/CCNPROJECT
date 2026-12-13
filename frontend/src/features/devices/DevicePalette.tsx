import { useReactFlow } from '@xyflow/react'
import type { DragEvent } from 'react'
import { findFreePosition } from '../../lib/flow'
import { ScenarioPanel } from '../scenarios/ScenarioPanel'
import { useEditorStore } from '../../stores/editorStore'
import { SITES, type DeviceTemplate } from '../../types/topology'
import { DEVICE_META, DRAG_MIME } from '../topology/deviceMeta'

const SHORTCUTS: [string, string][] = [
  ['Ctrl + S', 'Save'],
  ['Ctrl + Z', 'Undo'],
  ['Ctrl + Y', 'Redo'],
  ['Delete', 'Remove selection'],
  ['Shift + drag', 'Box select'],
  ['Esc', 'Clear selection'],
]

export function DevicePalette() {
  const catalog = useEditorStore((s) => s.catalog)
  const site = useEditorStore((s) => s.newDeviceSite)
  const setSite = useEditorStore((s) => s.setNewDeviceSite)
  const addDevice = useEditorStore((s) => s.addDevice)
  const flow = useReactFlow()

  const addAtCentre = (template: DeviceTemplate) => {
    const pane = document.querySelector('.react-flow')?.getBoundingClientRect()
    const screen = pane
      ? { x: pane.left + pane.width / 2, y: pane.top + pane.height / 2 }
      : { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const centre = flow.screenToFlowPosition(screen)
    const desired = { x: Math.round(centre.x - 84), y: Math.round(centre.y - 30) }
    const occupied = useEditorStore.getState().nodes.map((n) => n.position)
    addDevice(template.type, findFreePosition(occupied, desired))
  }

  const onDragStart = (event: DragEvent, template: DeviceTemplate) => {
    event.dataTransfer.setData(DRAG_MIME, template.type)
    event.dataTransfer.effectAllowed = 'copy'
  }

  return (
    <aside className="flex w-60 shrink-0 flex-col gap-5 overflow-y-auto border-r border-neutral-200 bg-white p-4">
      <section>
        <h2 className="panel-title">Devices</h2>
        <p className="mb-3 text-xs text-neutral-500">Drag onto the canvas, or click to add.</p>
        {catalog.length === 0 && <p className="text-xs text-neutral-500">Loading device catalog…</p>}
        <ul className="flex flex-col gap-2">
          {catalog.map((template) => {
            const meta = DEVICE_META[template.type]
            const Icon = meta.icon
            return (
              <li key={template.type}>
                <button
                  type="button"
                  draggable
                  onDragStart={(e) => onDragStart(e, template)}
                  onClick={() => addAtCentre(template)}
                  className="flex w-full cursor-grab items-center gap-3 rounded-xl border border-neutral-200 bg-white p-2.5 text-left transition hover:border-neutral-400 hover:bg-neutral-200/70 active:cursor-grabbing"
                  title={template.description}
                >
                  <span className={`flex size-9 items-center justify-center rounded-lg ring-1 ${meta.tile}`}>
                    <Icon className="size-5" strokeWidth={1.8} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-neutral-900">{template.label}</span>
                    <span className="block truncate text-xs text-neutral-500">
                      {template.interface_names.length} interfaces
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <section>
        <label htmlFor="new-device-site" className="panel-title block">
          Site for new devices
        </label>
        <select
          id="new-device-site"
          className="field"
          value={site ?? ''}
          onChange={(e) => setSite(e.target.value || null)}
        >
          <option value="">No site</option>
          {SITES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </section>

      <ScenarioPanel />

      <section className="mt-auto">
        <h2 className="panel-title">Shortcuts</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          {SHORTCUTS.map(([keys, action]) => (
            <div key={keys} className="contents">
              <dt>
                <kbd className="rounded bg-neutral-200 px-1.5 py-0.5 font-mono text-xs text-neutral-700">{keys}</kbd>
              </dt>
              <dd className="text-neutral-600">{action}</dd>
            </div>
          ))}
        </dl>
      </section>
    </aside>
  )
}
