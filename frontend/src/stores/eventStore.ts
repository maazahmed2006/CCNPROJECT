import { create } from 'zustand'
import type { PingResult, RouteChange } from '../types/topology'

export type EventKind =
  | 'packet_delivered'
  | 'packet_dropped'
  | 'acl_denied'
  | 'link_state_changed'
  | 'route_updated'
  | 'dhcp_lease_allocated'
  | 'scenario'

export interface SimEvent {
  seq: number
  time: string
  kind: EventKind
  message: string
  simulationId?: string
}

interface Counters {
  sent: number
  delivered: number
  dropped: number
  byReason: Record<string, number>
}

interface EventState {
  events: SimEvent[]
  counters: Counters
  log: (kind: EventKind, message: string, simulationId?: string) => void
  logPing: (result: PingResult) => void
  logRouteChanges: (changes: RouteChange[]) => void
  clear: () => void
}

let seq = 0
const emptyCounters = (): Counters => ({ sent: 0, delivered: 0, dropped: 0, byReason: {} })

/** Ordered log of backend-produced simulation outcomes (packets, link changes, routes, DHCP). */
export const useEventStore = create<EventState>((set, get) => ({
  events: [],
  counters: emptyCounters(),

  log: (kind, message, simulationId) =>
    set({
      events: [{ seq: ++seq, time: new Date().toLocaleTimeString(), kind, message, simulationId }, ...get().events].slice(0, 300),
    }),

  logPing: (result) => {
    const c = { ...get().counters, byReason: { ...get().counters.byReason } }
    for (const packet of [result.request, result.reply]) {
      if (!packet) continue
      c.sent++
      if (packet.status === 'delivered') c.delivered++
      else {
        c.dropped++
        const reason = packet.drop_reason ?? 'unknown'
        c.byReason[reason] = (c.byReason[reason] ?? 0) + 1
      }
    }
    set({ counters: c })
    const { request } = result
    if (request.denied_by) {
      get().log('acl_denied', `ACL ${request.denied_by.acl} on ${request.denied_by.interface} denied ${request.src_ip} → ${request.dst_ip}`, result.simulation_id)
    }
    get().log(result.success ? 'packet_delivered' : 'packet_dropped', `Ping ${request.src_ip ?? '?'} → ${request.dst_ip}: ${result.summary}`, result.simulation_id)
  },

  logRouteChanges: (changes) => {
    for (const c of changes) {
      const fmt = (r: RouteChange['old']) => (r ? `${r.next_hop ?? 'connected'} ${r.interface} (${r.metric})` : 'none')
      get().log('route_updated', `${c.router} ${c.prefix}: ${fmt(c.old)} → ${fmt(c.new)}`)
    }
  },

  clear: () => set({ events: [], counters: emptyCounters() }),
}))
