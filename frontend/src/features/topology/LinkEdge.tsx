import { BaseEdge, EdgeLabelRenderer, useInternalNode, type EdgeProps } from '@xyflow/react'
import { memo } from 'react'
import type { LinkEdge as LinkEdgeType } from '../../lib/flow'
import { along, borderPoint, center, offsetSegment, type Rect } from '../../lib/geometry'
import { useEditorStore } from '../../stores/editorStore'
import { currentHopTarget, linkTraceState, useSimulationStore } from '../../stores/simulationStore'

const PARALLEL_SPACING = 14

function rectOf(node: ReturnType<typeof useInternalNode>): Rect | null {
  if (!node) return null
  const width = node.measured.width ?? node.width ?? 0
  const height = node.measured.height ?? node.height ?? 0
  if (!width || !height) return null
  return { ...node.internals.positionAbsolute, width, height }
}

function LinkEdgeComponent({ id, source, target, selected }: EdgeProps<LinkEdgeType>) {
  const sourceNode = useInternalNode(source)
  const targetNode = useInternalNode(target)
  const link = useEditorStore((s) => s.topology.links.find((l) => l.id === id))
  const labels = useEditorStore((s) => {
    const l = s.topology.links.find((x) => x.id === id)
    if (!l) return null
    const name = (deviceId: string, interfaceId: string) =>
      s.topology.devices.find((d) => d.id === deviceId)?.interfaces.find((i) => i.id === interfaceId)?.name ?? '?'
    return `${name(l.a.device_id, l.a.interface_id)}|${name(l.b.device_id, l.b.interface_id)}`
  })
  // Index of this link among links joining the same pair of devices, centred around zero.
  const offset = useEditorStore((s) => {
    const pair = s.topology.links.filter(
      (l) =>
        (l.a.device_id === source && l.b.device_id === target) ||
        (l.a.device_id === target && l.b.device_id === source),
    )
    const index = pair.findIndex((l) => l.id === id)
    return (index - (pair.length - 1) / 2) * PARALLEL_SPACING
  })

  const trace = useSimulationStore((s) => linkTraceState(s, id))
  const packetKey = useSimulationStore((s) => {
    const t = currentHopTarget(s)
    return t && t.linkId === id ? `${t.deviceId}|${t.reply ? 1 : 0}` : ''
  })
  const packet = packetKey ? { deviceId: packetKey.split('|')[0], reply: packetKey.endsWith('|1') } : null

  const a = rectOf(sourceNode)
  const b = rectOf(targetNode)
  if (!a || !b || !link || !labels) return null

  const [rawStart, rawEnd] = offsetSegment(center(a), center(b), offset)
  const start = borderPoint({ ...a, x: a.x + rawStart.x - center(a).x, y: a.y + rawStart.y - center(a).y }, rawEnd)
  const end = borderPoint({ ...b, x: b.x + rawEnd.x - center(b).x, y: b.y + rawEnd.y - center(b).y }, rawStart)
  const path = `M ${start.x},${start.y} L ${end.x},${end.y}`
  const [labelA, labelB] = labels.split('|')
  const labelPosA = along(start, end, 26)
  const labelPosB = along(end, start, 26)
  const down = link.status === 'down'

  const traced = trace !== ''
  const stroke = selected ? '#34d399' : traced ? (packet?.reply ? '#38bdf8' : '#10b981') : down ? '#f43f5e' : '#64748b'
  // Packet moves toward the device of the current hop.
  const forward = packet ? packet.deviceId === target : true

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        interactionWidth={18}
        style={{
          stroke,
          strokeWidth: selected || traced ? 3 : 2,
          strokeDasharray: down ? '6 5' : undefined,
          opacity: trace === 'visited' ? 0.7 : 1,
        }}
      />
      {trace === 'current' && packet && (
        <circle key={`${packet.deviceId}-${packet.reply}`} r={7} fill={packet.reply ? '#38bdf8' : '#34d399'} stroke="#022c22" strokeWidth={2}>
          <animateMotion
            dur="0.7s"
            fill="freeze"
            path={forward ? path : `M ${end.x},${end.y} L ${start.x},${start.y}`}
          />
        </circle>
      )}
      <EdgeLabelRenderer>
        {[
          { text: labelA, pos: labelPosA },
          { text: labelB, pos: labelPosB },
        ].map(({ text, pos }, i) => (
          <div
            key={i}
            className="nodrag nopan pointer-events-none absolute rounded bg-slate-950/90 px-1 font-mono text-[10px] text-slate-300 ring-1 ring-slate-700"
            style={{ transform: `translate(-50%, -50%) translate(${pos.x}px, ${pos.y}px)` }}
          >
            {text}
          </div>
        ))}
        {down && (
          <div
            className="nodrag nopan pointer-events-none absolute rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white"
            style={{
              transform: `translate(-50%, -50%) translate(${(start.x + end.x) / 2}px, ${(start.y + end.y) / 2}px)`,
            }}
          >
            DOWN
          </div>
        )}
      </EdgeLabelRenderer>
    </>
  )
}

export const LinkEdge = memo(LinkEdgeComponent)
