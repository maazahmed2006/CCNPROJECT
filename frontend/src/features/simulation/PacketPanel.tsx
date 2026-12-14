import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react'
import { allHops, useSimulationStore } from '../../stores/simulationStore'
import type { Hop } from '../../types/topology'

const ACTION_STYLE: Record<Hop['action'], string> = {
  originate: 'bg-neutral-300 text-neutral-800',
  switch: 'bg-violet-500/20 text-violet-800',
  route: 'bg-sky-500/20 text-sky-800',
  deliver: 'bg-emerald-500/20 text-emerald-800',
  drop: 'bg-rose-500/25 text-rose-800',
}

// Plain-language names shown for each kind of step (the data values stay the same).
const ACTION_LABEL: Record<Hop['action'], string> = {
  originate: 'Start',
  switch: 'Switch',
  route: 'Router',
  deliver: 'Arrived',
  drop: 'Stopped',
}

const REASON_LABEL: Record<string, string> = {
  no_default_gateway: 'No gateway set',
  no_route: 'No route known',
  destination_unreachable: 'Nobody there',
  link_down: 'Cable is down',
  interface_down: 'Not plugged in',
  vlan_isolation: 'Different VLAN',
  ttl_expired: 'Time limit ran out',
  device_offline: 'Device is off',
  invalid_configuration: 'Setup problem',
  acl_denied: 'Blocked by a security rule',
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
    <div className="flex h-[38%] min-h-56 shrink-0 flex-col overflow-hidden border-t border-neutral-300 bg-white">
      <div className="flex items-center gap-3 border-b border-neutral-200 px-3 py-2">
        <span
          className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
            result.success ? 'bg-emerald-500/20 text-emerald-700' : 'bg-rose-500/20 text-rose-700'
          }`}
        >
          {result.success ? 'SUCCESS' : 'FAILED'}
        </span>
        <span className="font-mono text-xs text-neutral-700">
          Ping {result.request.src_ip ?? '?'} → {result.request.dst_ip}
        </span>
        <span className="min-w-0 flex-1 truncate text-xs text-neutral-600">
          {dropped ? `${REASON_LABEL[dropped.drop_reason ?? ''] ?? dropped.drop_reason} · ` : ''}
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
          <span className="w-12 text-center font-mono text-xs text-neutral-500">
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
                  <p className="px-2 pb-1 pt-1.5 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    {hop.leg === 'request' ? 'The message goes out' : 'The reply comes back'}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => setStep(index)}
                  className={`flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs ${
                    index === step ? 'bg-neutral-200' : index < step ? 'opacity-80 hover:bg-white' : 'opacity-45 hover:bg-white'
                  }`}
                >
                  <span className="w-5 shrink-0 pt-0.5 text-right font-mono text-xs text-neutral-500">{hop.seq}</span>
                  <span className={`w-20 shrink-0 rounded px-1.5 py-0.5 text-center text-xs font-semibold uppercase ${ACTION_STYLE[hop.action]}`}>
                    {ACTION_LABEL[hop.action]}
                  </span>
                  <span className="w-20 shrink-0 truncate font-medium text-neutral-900">{hop.device_name}</span>
                  <span className="min-w-0 flex-1 text-neutral-600">{hop.explanation}</span>
                </button>
              </li>
            )
          })}
        </ol>

        {current && (
          <dl className="grid content-start grid-cols-[auto_1fr] gap-x-3 gap-y-1 overflow-y-auto border-l border-neutral-200 p-3 text-xs">
            <dt className="col-span-2 mb-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Step {step + 1} of {hops.length} · {current.leg === 'request' ? 'message going out' : 'reply coming back'}
            </dt>
            <dd className="col-span-2 mb-2 rounded-md bg-neutral-100 p-2.5 text-sm leading-relaxed text-neutral-900">
              {current.explanation}
            </dd>
            <dt className="text-neutral-500">Device</dt>
            <dd className="text-neutral-900">{current.device_name}</dd>
            <dt className="text-neutral-500">Time limit (TTL)</dt>
            <dd className="font-mono text-neutral-800">{current.ttl}</dd>
            {current.ingress_interface && (
              <>
                <dt className="text-neutral-500">Came in on</dt>
                <dd className="font-mono text-neutral-800">{current.ingress_interface}</dd>
              </>
            )}
            {current.egress_interface && (
              <>
                <dt className="text-neutral-500">Goes out on</dt>
                <dd className="font-mono text-neutral-800">{current.egress_interface}</dd>
              </>
            )}
            {current.vlan != null && (
              <>
                <dt className="text-neutral-500">VLAN (group)</dt>
                <dd className="font-mono text-violet-700">{current.vlan}</dd>
              </>
            )}
            {current.route && (
              <>
                <dt className="text-neutral-500">Route used</dt>
                <dd className="font-mono text-sky-700">
                  {current.route.prefix}
                  <span className="block text-neutral-600">
                    {current.route.next_hop ? `next stop ${current.route.next_hop}` : 'attached directly'} · out{' '}
                    {current.route.interface} · cost {current.route.metric}
                  </span>
                </dd>
              </>
            )}
            {failed.status === 'dropped' && current.action === 'drop' && (
              <dd className="col-span-2 mt-1 rounded bg-rose-500/10 px-2 py-1 text-rose-700">
                Why it stopped: {REASON_LABEL[failed.drop_reason ?? ''] ?? failed.drop_reason}
              </dd>
            )}
          </dl>
        )}
      </div>
    </div>
  )
}
