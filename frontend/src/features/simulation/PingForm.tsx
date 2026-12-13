import { Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { useEditorStore } from '../../stores/editorStore'
import { useSimulationStore } from '../../stores/simulationStore'
import type { Device, RouteEntry } from '../../types/topology'

/** "Send ping from this device" section of the device inspector. */
export function PingForm({ device }: { device: Device }) {
  const devices = useEditorStore((s) => s.topology.devices)
  const running = useSimulationStore((s) => s.running)
  const ping = useSimulationStore((s) => s.ping)
  const [destination, setDestination] = useState('')
  const [ttl, setTtl] = useState(64)

  const targets = devices.flatMap((d) =>
    d.id === device.id
      ? []
      : d.interfaces
          .filter((i) => i.ip)
          .map((i) => ({ ip: i.ip!.split(/[/ ]/)[0], label: `${d.name} ${i.name}` })),
  )

  return (
    <section>
      <h3 className="panel-title">Send ping</h3>
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (destination.trim()) void ping(device.id, destination.trim(), ttl)
        }}
      >
        <input
          className="field py-1.5 font-mono text-xs"
          list={`ping-targets-${device.id}`}
          placeholder="Destination IP, e.g. 10.10.50.10"
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
          aria-label="Destination IP"
        />
        <datalist id={`ping-targets-${device.id}`}>
          {targets.map((t) => (
            <option key={`${t.ip}-${t.label}`} value={t.ip}>
              {t.label}
            </option>
          ))}
        </datalist>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-neutral-600">
            TTL
            <input
              type="number"
              min={1}
              max={255}
              className="field w-16 py-1 font-mono text-xs"
              value={ttl}
              onChange={(e) => setTtl(Math.min(255, Math.max(1, Number(e.target.value) || 1)))}
            />
          </label>
          <button type="submit" className="btn-primary ml-auto py-1 text-xs" disabled={running || !destination.trim()}>
            <Send className="size-3.5" /> {running ? 'Sending…' : 'Ping'}
          </button>
        </div>
      </form>
    </section>
  )
}

/** Router routing table, computed by the backend from the current (unsaved) topology. */
export function RoutingTable({ routerId }: { routerId: string }) {
  const topology = useEditorStore((s) => s.topology)
  const [routes, setRoutes] = useState<RouteEntry[] | null>(null)

  useEffect(() => {
    let cancelled = false
    const handle = setTimeout(() => {
      api
        .routes(useEditorStore.getState().currentTopology())
        .then((tables) => !cancelled && setRoutes(tables[routerId] ?? []))
        .catch(() => !cancelled && setRoutes(null))
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(handle)
    }
  }, [topology, routerId])

  return (
    <section>
      <h3 className="panel-title">Routing table</h3>
      {routes === null ? (
        <p className="text-xs text-neutral-500">Unavailable (fix topology errors first).</p>
      ) : routes.length === 0 ? (
        <p className="text-xs text-neutral-500">No routes. Give interfaces IP addresses and connect them with up links.</p>
      ) : (
        <table className="w-full table-fixed font-mono text-xs">
          <thead className="text-left text-neutral-500">
            <tr>
              <th className="w-[38%] pb-1 font-normal">Prefix</th>
              <th className="pb-1 font-normal">Next hop</th>
              <th className="w-14 pb-1 font-normal">Out</th>
              <th className="w-8 pb-1 text-right font-normal">Cost</th>
            </tr>
          </thead>
          <tbody>
            {routes.map((r) => (
              <tr key={`${r.prefix}-${r.interface}`} className="border-t border-neutral-200 text-neutral-700">
                <td className="truncate py-1 text-sky-700">{r.prefix}</td>
                <td className="truncate">{r.next_hop ?? <span className="text-neutral-500">connected</span>}</td>
                <td>{r.interface}</td>
                <td className="text-right">{r.metric}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
