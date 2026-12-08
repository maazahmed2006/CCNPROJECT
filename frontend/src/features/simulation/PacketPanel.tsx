import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react'
import { allHops, useSimulationStore } from '../../stores/simulationStore'
import type { Hop } from '../../types/topology'

const ACTION_STYLE: Record<Hop['action'], string> = {
  originate: 'bg-slate-700 text-slate-200',
  switch: 'bg-violet-500/20 text-violet-200',
  route: 'bg-sky-500/20 text-sky-200',
  deliver: 'bg-emerald-500/20 text-emerald-200',
  drop: 'bg-rose-500/25 text-rose-200',
}

const REASON_LABEL: Record<string, string> = {
  no_default_gateway: 'No default gateway',
  no_route: 'No matching route',
  destination_unreachable: 'Destination unreachable',
  link_down: 'Link down',
  interface_down: 'Interface down',
  vlan_isolation: 'VLAN isolation',
  ttl_expired: 'TTL expired',
  device_offline: 'Device offline',
  invalid_configuration: 'Invalid configuration',
  acl_denied: 'ACL denied',
}

/** Bottom drawer showing the backend-generated trace with step-by-step playback. */
export function PacketPanel() {
  const result = useSimulationStore((s) => s.result)
  const step = useSimulationStore((s) => s.step)
  const playing = useSimulationStore((s) => s.playing)
  const { play, pause, setStep, clear } = useSimulationStore.getState()
  if (!result) return null

  const hops = allHops(result)
  const current = hops[step]
  const failed = result.reply ?? result.request
  const dropped = [result.request, result.reply].find((p) => p?.status === 'dropped')

  return (
    <div className="absolute inset-x-3 bottom-3 z-10 flex max-h-[46%] flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-950/95 shadow-2xl backdrop-blur">
      <div className="flex items-center gap-3 border-b border-slate-800 px-3 py-2">
        <span
          className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
            result.success ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
          }`}
        >
          {result.success ? 'SUCCESS' : 'FAILED'}
        </span>
        <span className="font-mono text-xs text-slate-300">
          ICMP {result.request.src_ip ?? '?'} → {result.request.dst_ip}
        </span>
        <span className="min-w-0 flex-1 truncate text-xs text-slate-400">
          {dropped ? `${REASON_LABEL[dropped.drop_reason ?? ''] ?? dropped.drop_reason}: ` : ''}
          {result.summary}
        </span>
        <div className="flex items-center gap-1">
          <button type="button" className="icon-btn" aria-label="Previous hop" disabled={step <= 0} onClick={() => setStep(step - 1)}>
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" className="icon-btn" aria-label={playing ? 'Pause' : 'Play'} onClick={playing ? pause : play}>
            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Next hop"
            disabled={step >= hops.length - 1}
            onClick={() => setStep(step + 1)}
          >
            <ChevronRight className="size-4" />
          </button>
          <span className="w-12 text-center font-mono text-[11px] text-slate-500">
            {step + 1}/{hops.length}
          </span>
          <button type="button" className="icon-btn" aria-label="Close trace" onClick={clear}>
            <X className="size-4" />
          </button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <ol className="min-h-0 overflow-y-auto p-2">
          {hops.map((hop, index) => {
            const firstReply = hop.leg === 'reply' && hops[index - 1]?.leg === 'request'
            return (
              <li key={`${hop.leg}-${hop.seq}`}>
                {(index === 0 || firstReply) && (
                  <p className="px-2 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    {hop.leg === 'request' ? 'Echo request' : 'Echo reply'}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => setStep(index)}
                  className={`flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs ${
                    index === step ? 'bg-slate-800' : index < step ? 'opacity-80 hover:bg-slate-900' : 'opacity-45 hover:bg-slate-900'
                  }`}
                >
                  <span className="w-5 shrink-0 pt-0.5 text-right font-mono text-[10px] text-slate-500">{hop.seq}</span>
                  <span className={`w-16 shrink-0 rounded px-1.5 py-0.5 text-center text-[10px] font-semibold uppercase ${ACTION_STYLE[hop.action]}`}>
                    {hop.action}
                  </span>
                  <span className="w-20 shrink-0 truncate font-medium text-slate-100">{hop.device_name}</span>
                  <span className="min-w-0 flex-1 text-slate-400">{hop.explanation}</span>
                </button>
              </li>
            )
          })}
        </ol>

        {current && (
          <dl className="grid content-start grid-cols-[auto_1fr] gap-x-3 gap-y-1 overflow-y-auto border-l border-slate-800 p-3 text-xs">
            <dt className="col-span-2 mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Hop {current.seq} · {current.leg}
            </dt>
            <dt className="text-slate-500">Device</dt>
            <dd className="text-slate-100">{current.device_name}</dd>
            <dt className="text-slate-500">TTL</dt>
            <dd className="font-mono text-slate-200">{current.ttl}</dd>
            {current.ingress_interface && (
              <>
                <dt className="text-slate-500">In</dt>
                <dd className="font-mono text-slate-200">{current.ingress_interface}</dd>
              </>
            )}
            {current.egress_interface && (
              <>
                <dt className="text-slate-500">Out</dt>
                <dd className="font-mono text-slate-200">{current.egress_interface}</dd>
              </>
            )}
            {current.vlan != null && (
              <>
                <dt className="text-slate-500">VLAN</dt>
                <dd className="font-mono text-violet-300">{current.vlan}</dd>
              </>
            )}
            {current.route && (
              <>
                <dt className="text-slate-500">Route</dt>
                <dd className="font-mono text-sky-300">
                  {current.route.prefix}
                  <span className="block text-slate-400">
                    {current.route.next_hop ? `via ${current.route.next_hop}` : 'connected'} · {current.route.interface} ·{' '}
                    {current.route.source} · metric {current.route.metric}
                  </span>
                </dd>
              </>
            )}
            <dt className="col-span-2 mt-2 text-slate-300">{current.explanation}</dt>
            {failed.status === 'dropped' && current.action === 'drop' && (
              <dd className="col-span-2 mt-1 rounded bg-rose-500/10 px-2 py-1 text-rose-300">
                Drop reason: {REASON_LABEL[failed.drop_reason ?? ''] ?? failed.drop_reason}
              </dd>
            )}
          </dl>
        )}
      </div>
    </div>
  )
}
