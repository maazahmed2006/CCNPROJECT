import { Handle, Position, useConnection, type NodeProps } from '@xyflow/react'
import { memo } from 'react'
import type { DeviceNode as DeviceNodeType } from '../../lib/flow'
import { useAnalysisStore } from '../../stores/analysisStore'
import { useEditorStore } from '../../stores/editorStore'
import { nodeTraceState, useSimulationStore, type NodeTraceState } from '../../stores/simulationStore'
import { DEFAULT_SITE_BADGE, DEVICE_META, SITE_BADGE, TYPE_LABEL } from './deviceMeta'

const TRACE_CLASS: Record<NodeTraceState, string> = {
  '': '',
  visited: '!border-emerald-300',
  current: '!border-emerald-600 ring-4 ring-emerald-600/40 scale-105',
  'current-reply': '!border-sky-600 ring-4 ring-sky-600/40 scale-105',
  dropped: '!border-rose-500 ring-4 ring-rose-500/40 scale-105',
}

function DeviceNodeComponent({ id, selected }: NodeProps<DeviceNodeType>) {
  const device = useEditorStore((s) => s.topology.devices.find((d) => d.id === id))
  const usedPorts = useEditorStore(
    (s) => s.topology.links.filter((l) => l.a.device_id === id || l.b.device_id === id).length,
  )
  const errorCount = useAnalysisStore(
    (s) => s.analysis?.issues.filter((i) => i.device_id === id && i.severity === 'error').length ?? 0,
  )
  const primaryIp = device?.interfaces.find((i) => i.ip)?.ip
  const trace = useSimulationStore((s) => nodeTraceState(s, id))
  const connecting = useConnection((c) => c.inProgress)
  const isSource = useConnection((c) => c.inProgress && c.fromNode.id === id)
  if (!device) return null

  const meta = DEVICE_META[device.type]
  const Icon = meta.icon
  const offline = device.status === 'offline'

  return (
    <div
      className={[
        'group relative w-[168px] rounded-xl border bg-white/95 px-3 py-2.5 shadow-sm transition',
        selected ? 'border-emerald-600 ring-2 ring-emerald-600/40' : 'border-neutral-300 hover:border-neutral-500',
        offline ? 'opacity-60' : '',
        TRACE_CLASS[trace],
      ].join(' ')}
      title={`${device.name} (${device.type})`}
    >
      <div className="flex items-center gap-2.5">
        <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg ring-1 ${meta.tile}`}>
          <Icon className="size-5" strokeWidth={1.8} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span
              className={`size-2 shrink-0 rounded-full ${offline ? 'bg-rose-500' : 'bg-emerald-600'}`}
              aria-label={offline ? 'offline' : 'online'}
            />
            <span className="truncate text-sm font-semibold text-neutral-900">{device.name}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-neutral-600">
            <span>{TYPE_LABEL[device.type]}</span>
            <span aria-hidden>·</span>
            <span>
              {usedPorts}/{device.interfaces.length} ports
            </span>
          </div>
        </div>
      </div>
      {errorCount > 0 && (
        <span
          className="absolute -right-2 -top-2 flex size-5 items-center justify-center rounded-full bg-rose-500 text-xs font-bold text-white ring-2 ring-neutral-50"
          title={`${errorCount} configuration error(s)`}
        >
          {errorCount}
        </span>
      )}
      {primaryIp && device.type !== 'router' && (
        <p className="mt-1.5 truncate font-mono text-xs text-sky-700">{primaryIp}</p>
      )}
      {device.site && (
        <span
          className={`mt-2 inline-block rounded px-1.5 py-0.5 text-xs font-medium ${SITE_BADGE[device.site] ?? DEFAULT_SITE_BADGE}`}
        >
          {device.site}
        </span>
      )}
      {/* Links are drawn border-to-border (floating), so handle positions are cosmetic. */}
      <Handle
        id="out"
        type="source"
        position={Position.Right}
        className="!z-10 !size-3 !border-2 !border-white !bg-emerald-600 opacity-0 transition group-hover:opacity-100"
        title="Drag to another device to create a link"
      />
      {/* Whole-card drop target, only active while a link is being dragged. */}
      <Handle
        id="in"
        type="target"
        position={Position.Left}
        isConnectableStart={false}
        className={[
          '!absolute !inset-0 !size-auto !translate-none !transform-none !rounded-xl !border-0 !bg-transparent',
          connecting ? '' : '!pointer-events-none',
          connecting && !isSource ? 'ring-2 ring-emerald-600/60' : '',
        ].join(' ')}
      />
    </div>
  )
}

export const DeviceNode = memo(DeviceNodeComponent)
