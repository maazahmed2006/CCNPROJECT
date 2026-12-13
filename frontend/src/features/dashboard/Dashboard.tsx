import { useEffect, useState } from 'react'
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../../api/client'
import { topologyStats } from '../../lib/topology'
import { useEditorStore } from '../../stores/editorStore'
import { useEventStore, type EventKind } from '../../stores/eventStore'
import { useSimulationStore } from '../../stores/simulationStore'
import type { NetworkStatus } from '../../types/topology'

const KIND_STYLE: Record<EventKind, string> = {
  packet_delivered: 'text-emerald-700',
  packet_dropped: 'text-rose-700',
  acl_denied: 'text-amber-700',
  link_state_changed: 'text-orange-700',
  route_updated: 'text-sky-700',
  dhcp_lease_allocated: 'text-violet-700',
  scenario: 'text-neutral-800',
}

function Tile({ label, value, sub, tone = 'text-neutral-900' }: { label: string; value: string | number; sub?: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4">
      <p className="text-xs uppercase tracking-wider text-neutral-500">{label}</p>
      <p className={`mt-1 text-3xl font-semibold ${tone}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-neutral-500">{sub}</p>}
    </div>
  )
}

/** Monitoring view. Every number comes from the topology or from backend simulation results. */
export function Dashboard({ onOpenLab }: { onOpenLab: () => void }) {
  const topology = useEditorStore((s) => s.topology)
  const events = useEventStore((s) => s.events)
  const counters = useEventStore((s) => s.counters)
  const clear = useEventStore((s) => s.clear)
  const [status, setStatus] = useState<NetworkStatus | null>(null)
  const stats = topologyStats(topology)

  useEffect(() => {
    let cancelled = false
    api
      .status(useEditorStore.getState().currentTopology())
      .then((s) => !cancelled && setStatus(s))
      .catch(() => !cancelled && setStatus(null))
    return () => {
      cancelled = true
    }
  }, [topology])

  const reachable = status?.sites.filter((s) => s.reachable).length ?? 0
  const totalSites = status?.sites.length ?? 0
  const deliveryRate = counters.sent ? Math.round((counters.delivered / counters.sent) * 100) : null
  const health =
    topology.devices.length === 0
      ? { label: 'No network', tone: 'text-neutral-600' }
      : totalSites > 0 && reachable === totalSites && stats.linksDown === 0
        ? { label: 'Healthy', tone: 'text-emerald-700' }
        : reachable === 0 && totalSites > 0
          ? { label: 'Critical', tone: 'text-rose-700' }
          : { label: 'Degraded', tone: 'text-amber-700' }

  const reasons = Object.entries(counters.byReason).map(([name, value]) => ({ name, value }))
  const pie = [
    { name: 'Delivered', value: counters.delivered, color: '#16a34a' },
    { name: 'Dropped', value: counters.dropped, color: '#dc2626' },
  ]

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-5">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-xl font-semibold text-neutral-900">Network dashboard</h1>
            <p className="text-xs text-neutral-500">Live from the current topology and backend simulation results.</p>
          </div>
          <button type="button" className="btn-primary" onClick={onOpenLab}>
            Open topology lab
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Tile label="Network health" value={health.label} tone={health.tone} sub={status?.server_ip ? `Probe target ${status.server_ip}` : undefined} />
          <Tile label="Devices" value={topology.devices.length} sub={`${stats.online} online · ${stats.offline} offline`} />
          <Tile label="Links" value={topology.links.length} sub={`${stats.linksUp} up · ${stats.linksDown} failed`} tone={stats.linksDown ? 'text-amber-700' : 'text-neutral-900'} />
          <Tile label="Sites reachable" value={`${reachable}/${totalSites}`} sub="ping to the central server" tone={reachable < totalSites ? 'text-rose-700' : 'text-emerald-700'} />
          <Tile label="Packets sent" value={counters.sent} />
          <Tile label="Delivered" value={counters.delivered} tone="text-emerald-700" sub={deliveryRate !== null ? `${deliveryRate}% delivery` : undefined} />
          <Tile label="Dropped" value={counters.dropped} tone={counters.dropped ? 'text-rose-700' : 'text-neutral-900'} />
          <Tile label="Events" value={events.length} />
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="panel-title">Sites</h2>
            <ul className="flex flex-col gap-1.5 text-sm">
              {(status?.sites ?? []).map((s) => (
                <li key={s.site} className="flex items-center gap-2">
                  <span className={`size-2 rounded-full ${s.reachable ? 'bg-emerald-600' : 'bg-rose-500'}`} />
                  <span className="text-neutral-800">{s.site}</span>
                  <span className="ml-auto text-xs text-neutral-500">{s.reachable ? s.via : (s.reason ?? 'no addressed host')}</span>
                </li>
              ))}
              {!status?.sites.length && <li className="text-xs text-neutral-500">Assign devices to sites to see reachability.</li>}
            </ul>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="panel-title">Delivered vs dropped</h2>
            {counters.sent ? (
              <ResponsiveContainer width="100%" height={170}>
                <PieChart>
                  <Pie data={pie} dataKey="value" innerRadius={45} outerRadius={70} paddingAngle={2}>
                    {pie.map((p) => <Cell key={p.name} fill={p.color} stroke="none" />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: '#ffffff', border: '1px solid #e5e5e5', fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-xs text-neutral-500">Send a ping or run a scenario.</p>
            )}
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="panel-title">Drop reasons</h2>
            {reasons.length ? (
              <ResponsiveContainer width="100%" height={170}>
                <BarChart data={reasons} layout="vertical" margin={{ left: 10 }}>
                  <XAxis type="number" allowDecimals={false} stroke="#737373" fontSize={11} />
                  <YAxis type="category" dataKey="name" width={110} stroke="#737373" fontSize={10} />
                  <Tooltip contentStyle={{ background: '#ffffff', border: '1px solid #e5e5e5', fontSize: 12 }} />
                  <Bar dataKey="value" fill="#dc2626" radius={3} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-xs text-neutral-500">No dropped packets yet.</p>
            )}
          </div>
        </div>

        <EventLog events={events} onClear={clear} />
      </div>
    </div>
  )
}

export function EventLog({ events, onClear, compact = false }: { events: ReturnType<typeof useEventStore.getState>['events']; onClear: () => void; compact?: boolean }) {
  const history = useSimulationStore((s) => s.history)
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4">
      <div className="mb-2 flex items-center">
        <h2 className="panel-title mb-0">Event log</h2>
        <button type="button" className="ml-auto text-xs text-neutral-500 hover:text-neutral-800" onClick={onClear}>
          Clear
        </button>
      </div>
      <ol className={`flex flex-col gap-0.5 overflow-y-auto font-mono text-xs ${compact ? 'max-h-60' : 'max-h-96'}`}>
        {events.map((e) => {
          const ping = e.simulationId ? history.find((h) => h.simulation_id === e.simulationId) : undefined
          return (
            <li key={e.seq} className="flex gap-2">
              <span className="w-8 shrink-0 text-right text-neutral-400">{e.seq}</span>
              <span className="w-20 shrink-0 text-neutral-500">{e.time}</span>
              <span className={`w-40 shrink-0 ${KIND_STYLE[e.kind]}`}>{e.kind}</span>
              {ping ? (
                <button type="button" className="text-left text-neutral-700 underline decoration-neutral-400 hover:text-white" onClick={() => useSimulationStore.getState().show(ping)}>
                  {e.message}
                </button>
              ) : (
                <span className="text-neutral-700">{e.message}</span>
              )}
            </li>
          )
        })}
        {events.length === 0 && <li className="text-neutral-500">No events yet.</li>}
      </ol>
    </div>
  )
}
