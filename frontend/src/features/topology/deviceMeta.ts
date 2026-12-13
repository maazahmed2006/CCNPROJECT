import { Monitor, Network, Router, Server, type LucideIcon } from 'lucide-react'
import type { DeviceType } from '../../types/topology'

export interface DeviceMeta {
  icon: LucideIcon
  /** Tailwind classes for the icon tile. */
  tile: string
  accent: string
}

export const DEVICE_META: Record<DeviceType, DeviceMeta> = {
  router: { icon: Router, tile: 'bg-sky-500/15 text-sky-700 ring-sky-600/30', accent: '#0284c7' },
  switch: { icon: Network, tile: 'bg-violet-500/15 text-violet-700 ring-violet-600/30', accent: '#7c3aed' },
  pc: { icon: Monitor, tile: 'bg-amber-500/15 text-amber-700 ring-amber-600/30', accent: '#d97706' },
  server: { icon: Server, tile: 'bg-emerald-500/15 text-emerald-700 ring-emerald-600/30', accent: '#059669' },
}

/** Badge colours per site so devices from the same city are easy to spot. */
export const SITE_BADGE: Record<string, string> = {
  Islamabad: 'bg-emerald-500/15 text-emerald-700',
  Muzaffarabad: 'bg-sky-500/15 text-sky-700',
  Abbottabad: 'bg-orange-500/15 text-orange-700',
  Gilgit: 'bg-fuchsia-500/15 text-fuchsia-700',
}

export const DEFAULT_SITE_BADGE = 'bg-neutral-500/20 text-neutral-700'

export const TYPE_LABEL: Record<DeviceType, string> = {
  router: 'Router',
  switch: 'Switch',
  pc: 'PC',
  server: 'Server',
}

export const DRAG_MIME = 'application/paknet-device'
