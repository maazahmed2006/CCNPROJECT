import { AlertTriangle, Cable, ChevronDown, ChevronRight, Plus, X, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { peerOf } from '../../lib/topology'
import { useAnalysisStore } from '../../stores/analysisStore'
import { useEditorStore, type Selection } from '../../stores/editorStore'
import { InterfaceAclSelect } from './RouterEditors'
import { DEPARTMENT_VLANS, type ConfigIssue, type Device, type Interface, type Link } from '../../types/topology'

/** Text input that commits on blur/Enter and reverts on Escape. */
export function CommitInput({
  id,
  value,
  onCommit,
  placeholder,
  className = '',
  mono = true,
}: {
  id?: string
  value: string
  onCommit: (value: string) => void
  placeholder?: string
  className?: string
  mono?: boolean
}) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  return (
    <input
      id={id}
      className={`field py-1.5 ${mono ? 'font-mono text-xs' : ''} ${className}`}
      value={draft}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft.trim() !== value && onCommit(draft.trim())}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') setDraft(value)
      }}
    />
  )
}

export function IssueList({ issues, onSelect }: { issues: ConfigIssue[]; onSelect?: (s: Selection) => void }) {
  if (issues.length === 0) return null
  return (
    <ul className="flex flex-col gap-1.5">
      {issues.map((issue, i) => {
        const error = issue.severity === 'error'
        const Icon = error ? XCircle : AlertTriangle
        const target: Selection = issue.link_id
          ? { kind: 'link', id: issue.link_id }
          : issue.device_id
            ? { kind: 'device', id: issue.device_id }
            : null
        return (
          <li key={`${issue.code}-${i}`}>
            <button
              type="button"
              disabled={!onSelect || !target}
              onClick={() => onSelect?.(target)}
              className={`flex w-full gap-2 rounded-lg px-2.5 py-2 text-left text-xs ${
                error ? 'bg-rose-500/10 text-rose-700' : 'bg-amber-500/10 text-amber-800'
              } ${onSelect && target ? 'hover:brightness-125' : 'cursor-default'}`}
            >
              <Icon className="mt-0.5 size-3.5 shrink-0" />
              <span>{issue.message}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function parseVlanList(text: string): number[] | null {
  if (!text.trim()) return []
  const ids = new Set<number>()
  for (const part of text.split(',')) {
    const [lo, hi] = part.split('-').map((s) => Number(s.trim()))
    const end = hi ?? lo
    if (!Number.isInteger(lo) || !Number.isInteger(end) || lo < 1 || end > 4094 || lo > end) return null
    for (let v = lo; v <= end; v++) ids.add(v)
  }
  return [...ids].sort((a, b) => a - b)
}

function formatVlanList(ids: number[] = []): string {
  return ids.join(', ')
}

export function InterfaceRow({ device, iface, link }: { device: Device; iface: Interface; link?: Link }) {
  const [open, setOpen] = useState(false)
  const devices = useEditorStore((s) => s.topology.devices)
  const updateInterface = useEditorStore((s) => s.updateInterface)
  const select = useEditorStore((s) => s.select)
  const analysis = useAnalysisStore((s) => s.analysis)
  const subnet = analysis?.subnets[iface.id]
  const issues = analysis?.issues.filter((i) => i.interface_id === iface.id) ?? []
  const [vlanError, setVlanError] = useState<string | null>(null)

  const peer = link ? peerOf(link, device.id) : null
  const peerDevice = peer ? devices.find((d) => d.id === peer.device_id) : undefined
  const peerIface = peerDevice?.interfaces.find((i) => i.id === peer?.interface_id)
  const isSwitch = device.type === 'switch'
  const summary = isSwitch
    ? iface.mode === 'trunk'
      ? `trunk ${iface.allowed_vlans?.length ? formatVlanList(iface.allowed_vlans) : 'all'}`
      : iface.mode === 'access'
        ? `vlan ${iface.access_vlan ?? '?'}`
        : ''
    : (iface.ip ?? '')
  const hasError = issues.some((i) => i.severity === 'error')

  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs hover:bg-neutral-200/60"
      >
        {open ? <ChevronDown className="size-3 text-neutral-500" /> : <ChevronRight className="size-3 text-neutral-500" />}
        <span
          className={`size-1.5 shrink-0 rounded-full ${
            !link ? 'bg-neutral-400' : link.status === 'up' ? 'bg-emerald-600' : 'bg-rose-500'
          }`}
        />
        <span className="w-12 shrink-0 font-mono text-neutral-800">{iface.name}</span>
        <span className={`min-w-0 flex-1 truncate font-mono ${hasError ? 'text-rose-700' : 'text-sky-700'}`}>
          {summary}
        </span>
        <span className="max-w-24 truncate text-neutral-500">{peerDevice ? peerDevice.name : 'free'}</span>
      </button>

      {open && (
        <div className="flex flex-col gap-2 border-t border-neutral-200 bg-neutral-50/40 px-3 py-2.5">
          {isSwitch ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs text-neutral-600">
                  Mode
                  <select
                    className="field mt-1 py-1.5 text-xs"
                    value={iface.mode ?? ''}
                    onChange={(e) => {
                      const mode = (e.target.value || null) as Interface['mode']
                      updateInterface(device.id, iface.id, {
                        mode,
                        access_vlan: mode === 'access' ? (iface.access_vlan ?? 1) : null,
                        allowed_vlans: mode === 'trunk' ? (iface.allowed_vlans ?? []) : [],
                      })
                    }}
                  >
                    <option value="">unset</option>
                    <option value="access">access</option>
                    <option value="trunk">trunk</option>
                  </select>
                </label>
                {iface.mode === 'access' && (
                  <label className="text-xs text-neutral-600">
                    Access VLAN
                    <select
                      className="field mt-1 py-1.5 text-xs"
                      value={iface.access_vlan ?? ''}
                      onChange={(e) =>
                        updateInterface(device.id, iface.id, { access_vlan: e.target.value ? Number(e.target.value) : null })
                      }
                    >
                      <option value="">none</option>
                      {(device.vlans ?? []).map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.id} {v.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              {iface.mode === 'trunk' && (
                <label className="text-xs text-neutral-600">
                  Allowed VLANs <span className="text-neutral-400">(e.g. 10,20,30-50; empty = all)</span>
                  <CommitInput
                    className="mt-1"
                    value={formatVlanList(iface.allowed_vlans)}
                    placeholder="all"
                    onCommit={(text) => {
                      const ids = parseVlanList(text)
                      setVlanError(ids ? null : 'Use VLAN IDs 1–4094, separated by commas or ranges.')
                      if (ids) updateInterface(device.id, iface.id, { allowed_vlans: ids })
                    }}
                  />
                  {vlanError && <span className="mt-1 block text-rose-600">{vlanError}</span>}
                </label>
              )}
            </>
          ) : (
            <label className="text-xs text-neutral-600">
              IPv4 address / prefix
              <CommitInput
                className="mt-1"
                value={iface.ip ?? ''}
                placeholder="10.20.20.1/24"
                onCommit={(ip) => updateInterface(device.id, iface.id, { ip: ip || null })}
              />
            </label>
          )}

          {device.type === 'router' && <InterfaceAclSelect device={device} interfaceId={iface.id} />}

          {subnet && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 rounded-md bg-white px-2.5 py-2 font-mono text-xs">
              <dt className="text-neutral-500">network</dt>
              <dd className="text-neutral-700">{subnet.network}</dd>
              <dt className="text-neutral-500">mask</dt>
              <dd className="text-neutral-700">{subnet.netmask}</dd>
              <dt className="text-neutral-500">broadcast</dt>
              <dd className="text-neutral-700">{subnet.broadcast}</dd>
              <dt className="text-neutral-500">hosts</dt>
              <dd className="text-neutral-700">
                {subnet.first_host} – {subnet.last_host} ({subnet.usable_hosts})
              </dd>
            </dl>
          )}
          <IssueList issues={issues} />
          {link && (
            <button
              type="button"
              onClick={() => select({ kind: 'link', id: link.id })}
              className="flex items-center gap-1.5 self-start text-xs text-neutral-600 hover:text-emerald-700"
            >
              <Cable className="size-3" /> Link to {peerDevice?.name} {peerIface?.name}
            </button>
          )}
        </div>
      )}
    </li>
  )
}

export function GatewayField({ device }: { device: Device }) {
  const updateDevice = useEditorStore((s) => s.updateDevice)
  return (
    <div>
      <label htmlFor="device-gateway" className="field-label">
        Default gateway
      </label>
      <CommitInput
        id="device-gateway"
        value={device.gateway ?? ''}
        placeholder="10.20.20.1"
        onCommit={(gateway) => updateDevice(device.id, { gateway: gateway || null })}
      />
    </div>
  )
}

export function VlanEditor({ device }: { device: Device }) {
  const updateDevice = useEditorStore((s) => s.updateDevice)
  const vlans = device.vlans ?? []
  const [id, setId] = useState('')
  const [name, setName] = useState('')
  const parsed = Number(id)
  const error =
    id === ''
      ? null
      : !Number.isInteger(parsed) || parsed < 1 || parsed > 4094
        ? 'VLAN ID must be 1–4094.'
        : vlans.some((v) => v.id === parsed)
          ? 'VLAN already exists.'
          : null

  const set = (next: typeof vlans) => updateDevice(device.id, { vlans: [...next].sort((a, b) => a.id - b.id) })
  const missingDepartments = DEPARTMENT_VLANS.filter((d) => !vlans.some((v) => v.id === d.id))

  return (
    <section>
      <h3 className="panel-title">VLANs</h3>
      <ul className="mb-2 flex flex-wrap gap-1.5">
        {vlans.map((v) => (
          <li key={v.id} className="flex items-center gap-1 rounded-md bg-violet-500/15 py-0.5 pl-2 pr-1 text-xs text-violet-800">
            <span className="font-mono">{v.id}</span>
            {v.name && <span className="text-violet-700/70">{v.name}</span>}
            <button
              type="button"
              aria-label={`Remove VLAN ${v.id}`}
              onClick={() => set(vlans.filter((x) => x.id !== v.id))}
              className="rounded p-0.5 hover:bg-violet-500/30"
            >
              <X className="size-3" />
            </button>
          </li>
        ))}
        {vlans.length === 0 && <li className="text-xs text-neutral-500">No VLANs defined.</li>}
      </ul>
      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault()
          if (id && !error) {
            set([...vlans, { id: parsed, name: name.trim() }])
            setId('')
            setName('')
          }
        }}
      >
        <input className="field w-16 py-1.5 font-mono text-xs" placeholder="ID" value={id} onChange={(e) => setId(e.target.value)} />
        <input className="field py-1.5 text-xs" placeholder="Name" value={name} maxLength={32} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="icon-btn border border-neutral-300" disabled={!id || !!error} aria-label="Add VLAN">
          <Plus className="size-4" />
        </button>
      </form>
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
      {missingDepartments.length > 0 && (
        <button
          type="button"
          className="mt-2 text-xs text-emerald-700 hover:underline"
          onClick={() => set([...vlans, ...missingDepartments])}
        >
          + Add PakNet department VLANs (10 Police … 50 Servers)
        </button>
      )}
    </section>
  )
}
