import { create } from 'zustand'
import { api, ApiError } from '../api/client'
import type { Hop, PingResult } from '../types/topology'
import { useEditorStore } from './editorStore'
import { useEventStore } from './eventStore'
import { toast } from './toastStore'

const STEP_MS = 750

/** Request hops followed by reply hops, as one playable sequence. */
export function allHops(result: PingResult | null): (Hop & { leg: 'request' | 'reply' })[] {
  if (!result) return []
  return [
    ...result.request.hops.map((h) => ({ ...h, leg: 'request' as const })),
    ...(result.reply?.hops ?? []).map((h) => ({ ...h, leg: 'reply' as const })),
  ]
}

export interface SimulationState {
  result: PingResult | null
  /** Index into allHops(result); -1 = nothing shown yet. */
  step: number
  playing: boolean
  running: boolean
  history: PingResult[]
  ping: (sourceDeviceId: string, destinationIp: string, ttl?: number) => Promise<void>
  show: (result: PingResult) => void
  play: () => void
  pause: () => void
  setStep: (step: number) => void
  clear: () => void
}

let timer: ReturnType<typeof setInterval> | undefined

export const useSimulationStore = create<SimulationState>((set, get) => {
  const stopTimer = () => {
    clearInterval(timer)
    timer = undefined
  }

  return {
    result: null,
    step: -1,
    playing: false,
    running: false,
    history: [],

    ping: async (sourceDeviceId, destinationIp, ttl) => {
      set({ running: true })
      try {
        const result = await api.ping(useEditorStore.getState().currentTopology(), sourceDeviceId, destinationIp, ttl)
        set({ history: [result, ...get().history].slice(0, 20) })
        useEventStore.getState().logPing(result)
        get().show(result)
      } catch (error) {
        toast.error('Ping failed', error instanceof ApiError ? error.message : String(error),
          error instanceof ApiError ? error.details : undefined)
      } finally {
        set({ running: false })
      }
    },

    show: (result) => {
      stopTimer()
      set({ result, step: 0 })
      get().play()
    },

    play: () => {
      const total = allHops(get().result).length
      if (total === 0) return
      stopTimer()
      if (get().step >= total - 1) set({ step: 0 })
      set({ playing: true })
      timer = setInterval(() => {
        const { step } = get()
        if (step >= total - 1) {
          stopTimer()
          set({ playing: false })
        } else set({ step: step + 1 })
      }, STEP_MS)
    },

    pause: () => {
      stopTimer()
      set({ playing: false })
    },

    setStep: (step) => {
      stopTimer()
      set({ step, playing: false })
    },

    clear: () => {
      stopTimer()
      set({ result: null, step: -1, playing: false })
    },
  }
})

export type NodeTraceState = '' | 'visited' | 'current' | 'current-reply' | 'dropped'
export type LinkTraceState = '' | 'visited' | 'current'

/** Highlight for one device at the current playback step (primitive, so selectors stay stable). */
export function nodeTraceState(s: SimulationState, deviceId: string): NodeTraceState {
  const hops = allHops(s.result).slice(0, s.step + 1)
  const current = hops.at(-1)
  if (!current) return ''
  if (current.device_id === deviceId) {
    if (current.action === 'drop') return 'dropped'
    return current.leg === 'reply' ? 'current-reply' : 'current'
  }
  return hops.some((h) => h.device_id === deviceId) ? 'visited' : ''
}

export function linkTraceState(s: SimulationState, linkId: string): LinkTraceState {
  const hops = allHops(s.result).slice(0, s.step + 1)
  if (hops.at(-1)?.link_id === linkId) return 'current'
  return hops.some((h) => h.link_id === linkId) ? 'visited' : ''
}

/** Device the packet moves toward on the current link (for animation direction). */
export function currentHopTarget(s: SimulationState): { linkId: string | null; deviceId: string; reply: boolean } | null {
  const hop = allHops(s.result)[s.step]
  return hop ? { linkId: hop.link_id, deviceId: hop.device_id, reply: hop.leg === 'reply' } : null
}
