import { Plus, Trash2, Wifi } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, ApiError } from '../../api/client'
import { useEditorStore } from '../../stores/editorStore'
import { useEventStore } from '../../stores/eventStore'
import { toast } from '../../stores/toastStore'
import type { Acl, AclRule, Device, DhcpPool, DhcpResult, Link } from '../../types/topology'
import { CommitInput } from './ConfigEditors'

// ---------- ACLs: one rule per line, "permit|deny ip|icmp <src> <dst> [# description]" ----------

export function formatRules(rules: AclRule[]): string {
  return rules
    .map((r) => `${r.action} ${r.protocol} ${r.source} ${r.destination}${r.description ? ` # ${r.description}` : ''}`)
    .join('\n')
}

export function parseRules(text: string): { rules: AclRule[]; error: string | null } {
  const rules: AclRule[] = []
  const lines = text.split('\n')
  for (let n = 0; n < lines.length; n++) {
    const [body, ...comment] = lines[n].split('#')
    const parts = body.trim().split(/\s+/).filter(Boolean)
    if (parts.length === 0) continue
    const [action, protocol = 'ip', source = 'any', destination = 'any'] = parts
    if (action !== 'permit' && action !== 'deny') return { rules, error: `Line ${n + 1}: start with "permit" or "deny".` }
    if (protocol !== 'ip' && protocol !== 'icmp') return { rules, error: `Line ${n + 1}: protocol must be "ip" or "icmp".` }
    if (parts.length > 4) return { rules, error: `Line ${n + 1}: too many fields (use # for a description).` }
    rules.push({ action, protocol, source, destination, description: comment.join('#').trim() })
  }
  return { rules, error: null }
}

function AclCard({ acl, onChange, onDelete }: { acl: Acl; onChange: (a: Acl) => void; onDelete: () => void }) {
  const [text, setText] = useState(formatRules(acl.rules))
  const [error, setError] = useState<string | null>(null)
  useEffect(() => setText(formatRules(acl.rules)), [acl.rules])
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900 p-2.5">
      <div className="mb-1.5 flex items-center gap-2">
        <span className="font-mono text-xs font-semibold text-amber-200">{acl.name}</span>
        <span className="text-[10px] text-slate-500">{acl.rules.length} rules + implicit deny</span>
        <button type="button" className="icon-btn ml-auto p-1" aria-label={`Delete ACL ${acl.name}`} onClick={onDelete}>
          <Trash2 className="size-3.5" />
        </button>
      </div>
      <textarea
        className="field min-h-24 resize-y font-mono text-[11px] leading-relaxed"
        value={text}
        spellCheck={false}
        placeholder={'permit ip 10.20.20.0/24 any # rescue\ndeny ip any any'}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          const parsed = parseRules(text)
          setError(parsed.error)
          if (!parsed.error) onChange({ ...acl, rules: parsed.rules })
        }}
      />
      {error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
    </div>
  )
}

export function AclEditor({ device }: { device: Device }) {
  const updateDevice = useEditorStore((s) => s.updateDevice)
  const acls = device.acls ?? []
  const [name, setName] = useState('')
  const set = (next: Acl[]) => updateDevice(device.id, { acls: next })
  const clean = name.trim().toUpperCase().replace(/\s+/g, '-')

  return (
    <section>
      <h3 className="panel-title">Access control lists</h3>
      <div className="flex flex-col gap-2">
        {acls.map((acl, i) => (
          <AclCard
            key={acl.name}
            acl={acl}
            onChange={(a) => set(acls.map((x, j) => (j === i ? a : x)))}
            onDelete={() => set(acls.filter((_, j) => j !== i))}
          />
        ))}
      </div>
      <form
        className="mt-2 flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault()
          if (clean && !acls.some((a) => a.name === clean)) {
            set([...acls, { name: clean, rules: [] }])
            setName('')
          }
        }}
      >
        <input className="field py-1.5 font-mono text-xs" placeholder="New ACL name" maxLength={32} value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="icon-btn border border-slate-700" aria-label="Add ACL" disabled={!clean}>
          <Plus className="size-4" />
        </button>
      </form>
      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
        First matching rule wins; unmatched traffic is denied. Apply an ACL in or out on an interface below.
      </p>
    </section>
  )
}

/** In/out ACL selects for one router interface. */
export function InterfaceAclSelect({ device, interfaceId }: { device: Device; interfaceId: string }) {
  const updateInterface = useEditorStore((s) => s.updateInterface)
  const iface = device.interfaces.find((i) => i.id === interfaceId)
  if (!iface) return null
  const names = (device.acls ?? []).map((a) => a.name)
  const select = (dir: 'acl_in' | 'acl_out') => (
    <label className="text-[11px] text-slate-400">
      ACL {dir === 'acl_in' ? 'in' : 'out'}
      <select
        className="field mt-1 py-1.5 text-xs"
        value={iface[dir] ?? ''}
        onChange={(e) => updateInterface(device.id, iface.id, { [dir]: e.target.value || null })}
      >
        <option value="">none</option>
        {names.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
        {iface[dir] && !names.includes(iface[dir]!) && <option value={iface[dir]!}>{iface[dir]} (missing)</option>}
      </select>
    </label>
  )
  return (
    <div className="grid grid-cols-2 gap-2">
      {select('acl_in')}
      {select('acl_out')}
    </div>
  )
}

// ---------- DHCP ----------

function PoolCard({ pool, devices, onChange, onDelete }: { pool: DhcpPool; devices: Device[]; onChange: (p: DhcpPool) => void; onDelete: () => void }) {
  const field = (label: string, key: 'network' | 'gateway' | 'dns', placeholder: string) => (
    <label className="text-[11px] text-slate-400">
      {label}
      <CommitInput className="mt-1" value={pool[key] ?? ''} placeholder={placeholder} onCommit={(v) => onChange({ ...pool, [key]: v || null })} />
    </label>
  )
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-800 bg-slate-900 p-2.5">
      <div className="flex items-center">
        <span className="font-mono text-xs font-semibold text-sky-200">{pool.name}</span>
        <button type="button" className="icon-btn ml-auto p-1" aria-label={`Delete pool ${pool.name}`} onClick={onDelete}>
          <Trash2 className="size-3.5" />
        </button>
      </div>
      {field('Network', 'network', '10.40.20.0/24')}
      <div className="grid grid-cols-2 gap-2">
        {field('Gateway', 'gateway', '10.40.20.1')}
        {field('DNS', 'dns', '10.10.50.10')}
      </div>
      <label className="text-[11px] text-slate-400">
        Excluded (comma separated, ranges with -)
        <CommitInput
          className="mt-1"
          value={pool.excluded.join(', ')}
          placeholder="10.40.20.1-10.40.20.99"
          onCommit={(v) => onChange({ ...pool, excluded: v.split(',').map((s) => s.trim()).filter(Boolean) })}
        />
      </label>
      <div>
        <p className="text-[11px] text-slate-400">Leases ({pool.leases.length})</p>
        {pool.leases.length > 0 && (
          <ul className="mt-1 font-mono text-[10.5px] text-slate-300">
            {pool.leases.map((l) => (
              <li key={`${l.device_id}-${l.interface_id}`} className="flex justify-between">
                <span>{l.ip}</span>
                <span className="text-slate-500">{devices.find((d) => d.id === l.device_id)?.name ?? l.device_id}</span>
              </li>
            ))}
          </ul>
        )}
        {pool.leases.length > 0 && (
          <button type="button" className="mt-1 text-[11px] text-slate-400 hover:text-rose-300" onClick={() => onChange({ ...pool, leases: [] })}>
            Clear leases
          </button>
        )}
      </div>
    </div>
  )
}

export function DhcpPoolEditor({ device }: { device: Device }) {
  const updateDevice = useEditorStore((s) => s.updateDevice)
  const devices = useEditorStore((s) => s.topology.devices)
  const pools = device.dhcp_pools ?? []
  const set = (next: DhcpPool[]) => updateDevice(device.id, { dhcp_pools: next })
  return (
    <section>
      <h3 className="panel-title">DHCP pools</h3>
      <div className="flex flex-col gap-2">
        {pools.map((p, i) => (
          <PoolCard key={p.name} pool={p} devices={devices} onChange={(np) => set(pools.map((x, j) => (j === i ? np : x)))} onDelete={() => set(pools.filter((_, j) => j !== i))} />
        ))}
      </div>
      <button
        type="button"
        className="mt-2 text-[11px] text-emerald-300 hover:underline"
        onClick={() => {
          let n = pools.length + 1
          while (pools.some((p) => p.name === `POOL${n}`)) n++
          set([...pools, { name: `POOL${n}`, network: '', gateway: null, dns: null, excluded: [], leases: [] }])
        }}
      >
        + Add pool
      </button>
    </section>
  )
}

export function DhcpClientButton({ device }: { device: Device }) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<DhcpResult | null>(null)
  const run = async () => {
    setBusy(true)
    try {
      const res = await api.dhcp(useEditorStore.getState().currentTopology(), device.id)
      setResult(res)
      if (res.success && res.topology) {
        useEditorStore.getState().applyTopology(res.topology)
        useEventStore.getState().log('dhcp_lease_allocated', `${device.name}: ${res.summary}`)
      } else toast.error('DHCP failed', res.summary)
    } catch (e) {
      toast.error('DHCP failed', e instanceof ApiError ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section>
      <button type="button" className="btn w-full justify-center text-xs" disabled={busy} onClick={run}>
        <Wifi className="size-3.5" /> {busy ? 'Requesting…' : 'Get address by DHCP'}
      </button>
      {result && (
        <ol className="mt-2 flex flex-col gap-1 text-[11px]">
          {result.steps.map((s, i) => (
            <li key={i} className="flex gap-2">
              <span className={`w-16 shrink-0 rounded px-1 text-center font-mono font-semibold ${s.message === 'NAK' ? 'bg-rose-500/20 text-rose-200' : 'bg-sky-500/15 text-sky-200'}`}>{s.message}</span>
              <span className="text-slate-400">{s.explanation}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export function RoutingToggle({ device }: { device: Device }) {
  const updateDevice = useEditorStore((s) => s.updateDevice)
  const on = device.routing_enabled !== false
  return (
    <label className="flex items-center gap-2 text-xs text-slate-300">
      <input type="checkbox" checked={on} onChange={(e) => updateDevice(device.id, { routing_enabled: e.target.checked })} className="accent-emerald-500" />
      Link-state routing (OSPF-inspired)
    </label>
  )
}

/** Changes link state through the backend and logs the recalculated routes. */
export async function setLinkStatus(link: Link, status: 'up' | 'down') {
  const editor = useEditorStore.getState()
  const events = useEventStore.getState()
  try {
    const { route_changes } = await api.linkChange(editor.currentTopology(), link.id, status)
    editor.updateLink(link.id, { status })
    events.log('link_state_changed', `Link ${link.id} is now ${status}. ${route_changes.length} route(s) recalculated.`)
    events.logRouteChanges(route_changes)
    if (route_changes.length) toast.info(`Link ${status}`, `${route_changes.length} route(s) recalculated. See the event log.`)
  } catch {
    // Backend unavailable or topology invalid: still apply the change locally.
    editor.updateLink(link.id, { status })
    events.log('link_state_changed', `Link ${link.id} is now ${status}.`)
  }
}
