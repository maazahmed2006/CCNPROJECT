import { Monitor, Network, Router, Server, type LucideIcon } from 'lucide-react'
import type { DeviceType } from '../../types/topology'

export interface DeviceMeta {
  icon: LucideIcon
  /** Tailwind classes for the icon tile. */
  tile: string
  accent: string
}

export const DEVICE_META: Record<DeviceType, DeviceMeta> = {
  router: { icon: Router, tile: 'bg-sky-500/15 text-sky-300 ring-sky-400/30', accent: '#38bdf8' },
  switch: { icon: Network, tile: 'bg-violet-500/15 text-violet-300 ring-violet-400/30', accent: '#a78bfa' },
  pc: { icon: Monitor, tile: 'bg-amber-500/15 text-amber-300 ring-amber-400/30', accent: '#fbbf24' },
  server: { icon: Server, tile: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30', accent: '#34d399' },
}

/** Badge colours per site so devices from the same city are easy to spot. */
export const SITE_BADGE: Record<string, string> = {
  Islamabad: 'bg-emerald-500/15 text-emerald-300',
  Muzaffarabad: 'bg-sky-500/15 text-sky-300',
  Abbottabad: 'bg-orange-500/15 text-orange-300',
  Gilgit: 'bg-fuchsia-500/15 text-fuchsia-300',
}

export const DEFAULT_SITE_BADGE = 'bg-slate-500/20 text-slate-300'

export const TYPE_LABEL: Record<DeviceType, string> = {
  router: 'Router',
  switch: 'Switch',
  pc: 'PC',
  server: 'Server',
}

export const DRAG_MIME = 'application/paknet-device'
