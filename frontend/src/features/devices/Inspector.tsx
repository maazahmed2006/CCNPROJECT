import { ArrowLeftRight, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { interfaceUsage, localIssues, topologyStats } from '../../lib/topology'
import { issuesForDevice, issuesForLink, useAnalysisStore } from '../../stores/analysisStore'
import { useEditorStore } from '../../stores/editorStore'
import { SITES, type Device, type Link, type LinkEndpoint } from '../../types/topology'
import { DEVICE_META } from '../topology/deviceMeta'
import { PingForm, RoutingTable } from '../simulation/PingForm'
import { AclEditor, DhcpClientButton, DhcpPoolEditor, RoutingToggle, setLinkStatus } from './RouterEditors'
import { CommitInput, GatewayField, InterfaceRow, IssueList, VlanEditor } from './ConfigEditors'

export function Inspector() {
  const selection = useEditorStore((s) => s.selection)
  const device = useEditorStore((s) =>
    selection?.kind === 'device' ? s.topology.devices.find((d) => d.id === selection.id) : undefined,
  )
  const link = useEditorStore((s) =>
    selection?.kind === 'link' ? s.topology.links.find((l) => l.id === selection.id) : undefined,
  )

  return (
    <aside className="flex w-80 shrink-0 flex-col overflow-y-auto border-l border-neutral-200 bg-white">
      {device ? (
        <DeviceInspector key={device.id} device={device} />
      ) : link ? (
        <LinkInspector key={link.id} link={link} />
      ) : (
        <Overview />
      )}
    </aside>
  )
}

function DeviceInspector({ device }: { device: Device }) {
  const devices = useEditorStore((s) => s.topology.devices)
  const links = useEditorStore((s) => s.topology.links)
  const updateDevice = useEditorStore((s) => s.updateDevice)
  const deleteDevices = useEditorStore((s) => s.deleteDevices)
  const analysis = useAnalysisStore((s) => s.analysis)
  const [name, setName] = useState(device.name)

  useEffect(() => setName(device.name), [device.name])

  const trimmed = name.trim()
  const nameError = !trimmed
    ? 'Name is required.'
    : trimmed.length > 64
      ? 'Name must be 64 characters or fewer.'
      : devices.some((d) => d.id !== device.id && d.name.toLowerCase() === trimmed.toLowerCase())
        ? 'Another device already uses this name.'
        : null

  const commitName = () => {
    if (!nameError && trimmed !== device.name) updateDevice(device.id, { name: trimmed })
    else if (nameError) setName(device.name)
  }

  const usage = interfaceUsage(links)
  const meta = DEVICE_META[device.type]
  const Icon = meta.icon

  return (
    <div className="flex flex-col gap-5 p-4">
      <header className="flex items-center gap-3">
        <span className={`flex size-10 items-center justify-center rounded-xl ring-1 ${meta.tile}`}>
          <Icon className="size-5" strokeWidth={1.8} />
        </span>
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-wider text-neutral-500">{device.type}</p>
          <h2 className="truncate text-base font-semibold text-neutral-900">{device.name}</h2>
        </div>
      </header>

      <div className="flex flex-col gap-3">
        <div>
          <label htmlFor="device-name" className="field-label">
            Name
          </label>
          <input
            id="device-name"
            className={`field ${nameError ? 'field-error' : ''}`}
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
              if (e.key === 'Escape') setName(device.name)
            }}
            aria-invalid={nameError ? true : undefined}
          />
          {nameError && <p className="mt-1 text-xs text-rose-600">{nameError}</p>}
        </div>

        <div>
          <label htmlFor="device-site" className="field-label">
            Site
          </label>
          <select
            id="device-site"
            className="field"
            value={device.site ?? ''}
            onChange={(e) => updateDevice(device.id, { site: e.target.value || null })}
          >
            <option value="">No site</option>
            {SITES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="field-label">Operational state</span>
          <Toggle
            options={[
              { value: 'online', label: 'Online', tone: 'emerald' },
              { value: 'offline', label: 'Offline', tone: 'rose' },
            ]}
            value={device.status}
            onChange={(status) => updateDevice(device.id, { status: status as Device['status'] })}
          />
        </div>

        {(device.type === 'pc' || device.type === 'server') && <GatewayField device={device} />}

        <div>
          <span className="field-label">Device ID</span>
          <code className="block truncate rounded-md bg-white px-2 py-1.5 font-mono text-xs text-neutral-600">
            {device.id}
          </code>
        </div>
      </div>

      <IssueList issues={issuesForDevice(analysis, device.id)} />

      {device.type !== 'switch' && <PingForm device={device} />}
      {(device.type === 'pc' || device.type === 'server') && <DhcpClientButton device={device} />}
      {device.type === 'router' && <RoutingToggle device={device} />}
      {device.type === 'router' && <RoutingTable routerId={device.id} />}
      {device.type === 'router' && <AclEditor device={device} />}
      {(device.type === 'router' || device.type === 'server') && <DhcpPoolEditor device={device} />}

      {device.type === 'switch' && <VlanEditor device={device} />}

      <section>
        <h3 className="panel-title">
          Interfaces{' '}
          <span className="font-normal normal-case text-neutral-500">
            ({device.interfaces.filter((i) => usage.has(i.id)).length}/{device.interfaces.length} in use)
          </span>
        </h3>
        <ul className="divide-y divide-neutral-200 overflow-hidden rounded-lg border border-neutral-200">
          {device.interfaces.map((iface) => (
            <InterfaceRow key={iface.id} device={device} iface={iface} link={usage.get(iface.id)} />
          ))}
        </ul>
        <p className="mt-2 text-xs leading-relaxed text-neutral-500">
          Click an interface to configure it. Routing settings arrive in a later phase.
        </p>
      </section>

      <button type="button" className="btn-danger" onClick={() => deleteDevices([device.id])}>
        <Trash2 className="size-4" /> Delete device
      </button>
    </div>
  )
}

function LinkInspector({ link }: { link: Link }) {
  const devices = useEditorStore((s) => s.topology.devices)
  const links = useEditorStore((s) => s.topology.links)
  const updateLink = useEditorStore((s) => s.updateLink)
  const deleteLinks = useEditorStore((s) => s.deleteLinks)
  const select = useEditorStore((s) => s.select)
  const analysis = useAnalysisStore((s) => s.analysis)
  const linkIssues = issuesForLink(analysis, link.id)
  const usage = interfaceUsage(links)

  const endpoint = (side: 'a' | 'b', end: LinkEndpoint) => {
    const device = devices.find((d) => d.id === end.device_id)
    if (!device) return null
    const meta = DEVICE_META[device.type]
    const Icon = meta.icon
    return (
      <div className="rounded-lg border border-neutral-200 bg-white p-3">
        <button
          type="button"
          onClick={() => select({ kind: 'device', id: device.id })}
          className="mb-2 flex items-center gap-2 text-sm font-medium text-neutral-900 hover:text-emerald-700"
        >
          <Icon className="size-4" /> {device.name}
          <span className="text-xs font-normal uppercase text-neutral-500">end {side.toUpperCase()}</span>
        </button>
        <label htmlFor={`link-${side}-iface`} className="field-label">
          Interface
        </label>
        <select
          id={`link-${side}-iface`}
          className="field font-mono"
          value={end.interface_id}
          onChange={(e) => updateLink(link.id, { [side]: { device_id: device.id, interface_id: e.target.value } })}
        >
          {device.interfaces.map((iface) => {
            const other = usage.get(iface.id)
            const taken = other !== undefined && other.id !== link.id
            return (
              <option key={iface.id} value={iface.id} disabled={taken}>
                {iface.name}
                {taken ? ' (in use)' : ''}
              </option>
            )
          })}
        </select>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5 p-4">
      <header className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-neutral-200 text-neutral-700 ring-1 ring-neutral-300">
          <ArrowLeftRight className="size-5" />
        </span>
        <div>
          <p className="text-xs uppercase tracking-wider text-neutral-500">Link</p>
          <h2 className="font-mono text-sm text-neutral-700">{link.id}</h2>
        </div>
      </header>

      {endpoint('a', link.a)}
      {endpoint('b', link.b)}

      <div>
        <span className="field-label">Link state</span>
        <Toggle
          options={[
            { value: 'up', label: 'Up', tone: 'emerald' },
            { value: 'down', label: 'Down', tone: 'rose' },
          ]}
          value={link.status}
          onChange={(status) => void setLinkStatus(link, status as Link['status'])}
        />
      </div>

      <div>
        <label htmlFor="link-cost" className="field-label">
          Routing cost <span className="text-neutral-400">(1–65535, lower is preferred)</span>
        </label>
        <CommitInput
          id="link-cost"
          value={String(link.cost ?? 10)}
          onCommit={(text) => {
            const cost = Number(text)
            if (Number.isInteger(cost) && cost >= 1 && cost <= 65535) updateLink(link.id, { cost })
          }}
        />
        <p className="mt-2 text-xs leading-relaxed text-neutral-500">
          Routers recompute shortest paths (Dijkstra) over up links using these costs. Packets already sent are not
          rerouted; new packets use the new routes.
        </p>
      </div>

      <IssueList issues={linkIssues} />

      <button type="button" className="btn-danger" onClick={() => deleteLinks([link.id])}>
        <Trash2 className="size-4" /> Delete link
      </button>
    </div>
  )
}

function Overview() {
  const topology = useEditorStore((s) => s.topology)
  const project = useEditorStore((s) => s.project)
  const select = useEditorStore((s) => s.select)
  const analysis = useAnalysisStore((s) => s.analysis)
  const stats = topologyStats(topology)
  const issues = localIssues(topology)
  const configIssues = analysis?.issues ?? []

  const tiles: [string, number, string][] = [
    ['Routers', stats.devicesByType.router, 'text-sky-700'],
    ['Switches', stats.devicesByType.switch, 'text-violet-700'],
    ['PCs', stats.devicesByType.pc, 'text-amber-700'],
    ['Servers', stats.devicesByType.server, 'text-emerald-700'],
  ]

  return (
    <div className="flex flex-col gap-5 p-4">
      <header>
        <p className="text-xs uppercase tracking-wider text-neutral-500">Topology overview</p>
        <h2 className="truncate text-base font-semibold text-neutral-900">{project?.name ?? 'Unsaved workspace'}</h2>
        {project?.description && <p className="mt-1 text-xs text-neutral-600">{project.description}</p>}
      </header>

      <div className="grid grid-cols-2 gap-2">
        {tiles.map(([label, value, tone]) => (
          <div key={label} className="rounded-lg border border-neutral-200 bg-white p-3">
            <p className={`text-2xl font-semibold ${tone}`}>{value}</p>
            <p className="text-xs text-neutral-500">{label}</p>
          </div>
        ))}
      </div>

      <dl className="grid grid-cols-2 gap-y-1.5 text-xs">
        <dt className="text-neutral-500">Devices online</dt>
        <dd className="text-right text-neutral-800">
          {stats.online} <span className="text-neutral-500">/ {topology.devices.length}</span>
        </dd>
        <dt className="text-neutral-500">Links up</dt>
        <dd className="text-right text-neutral-800">
          {stats.linksUp} <span className="text-neutral-500">/ {topology.links.length}</span>
        </dd>
        <dt className="text-neutral-500">Sites</dt>
        <dd className="text-right text-neutral-800">{stats.sites.length ? stats.sites.join(', ') : '—'}</dd>
      </dl>

      <section>
        <h3 className="panel-title">
          Checks
          {analysis && (analysis.error_count > 0 || analysis.warning_count > 0) && (
            <span className="ml-2 font-normal normal-case">
              <span className="text-rose-600">{analysis.error_count} errors</span>
              {' · '}
              <span className="text-amber-700">{analysis.warning_count} warnings</span>
            </span>
          )}
        </h3>
        <div className="mb-1.5 max-h-80 overflow-y-auto">
          <IssueList issues={configIssues} onSelect={select} />
        </div>
        {issues.length === 0 && configIssues.length === 0 ? (
          <p className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700">No problems found.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {issues.map((issue) => (
              <li key={`${issue.code}-${issue.entityId}`}>
                <button
                  type="button"
                  onClick={() => select({ kind: 'device', id: issue.entityId })}
                  className="w-full rounded-lg bg-rose-500/10 px-3 py-2 text-left text-xs text-rose-700 hover:bg-rose-500/20"
                >
                  {issue.message}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs leading-relaxed text-neutral-500">
          The backend checks the whole topology again when you save and rejects invalid changes.
        </p>
      </section>

      <p className="text-xs text-neutral-500">Select a device or link to edit it.</p>
    </div>
  )
}

interface ToggleOption {
  value: string
  label: string
  tone: 'emerald' | 'rose'
}

function Toggle({ options, value, onChange }: { options: ToggleOption[]; value: string; onChange: (v: string) => void }) {
  return (
    <div role="radiogroup" className="grid grid-cols-2 gap-1 rounded-lg bg-white p-1 ring-1 ring-neutral-200">
      {options.map((option) => {
        const active = option.value === value
        const tone =
          option.tone === 'emerald' ? 'bg-emerald-500/20 text-emerald-700' : 'bg-rose-500/20 text-rose-700'
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`rounded-md px-2 py-1.5 text-xs font-medium transition ${active ? tone : 'text-neutral-600 hover:text-neutral-800'}`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
