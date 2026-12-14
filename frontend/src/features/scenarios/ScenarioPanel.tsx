import { ArrowLeft, CheckCircle2, Map, PlayCircle, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useReactFlow } from '@xyflow/react'
import { api, ApiError } from '../../api/client'
import { useEditorStore } from '../../stores/editorStore'
import { useEventStore } from '../../stores/eventStore'
import { useProjectStore } from '../../stores/projectStore'
import { useSimulationStore } from '../../stores/simulationStore'
import { toast } from '../../stores/toastStore'
import { useUiStore } from '../../stores/uiStore'
import type { ScenarioRun } from '../../types/topology'

type ScenarioInfo = { id: string; title: string; description: string }

export function ScenarioPanel() {
  const [list, setList] = useState<ScenarioInfo[]>([])
  const [run, setRun] = useState<ScenarioRun | null>(null)
  const [busy, setBusy] = useState(false)
  const { fitView } = useReactFlow()
  const refit = () => setTimeout(() => void fitView({ padding: 60, duration: 300 }), 80)

  useEffect(() => {
    api.scenarios().then(setList).catch(() => setList([]))
  }, [])

  const loadExample = async () => {
    const dirty = useEditorStore.getState().dirty
    if (dirty && !window.confirm('You have unsaved changes. Replace them with the example network?')) return
    try {
      const topology = await api.exampleTopology()
      if (await useProjectStore.getState().create('Pakistan Emergency Network', 'Seeded four-site PakNet example.', topology)) refit()
    } catch (e) {
      toast.error('Could not load example', e instanceof ApiError ? e.message : String(e))
    }
  }

  const start = async (id: string) => {
    const dirty = useEditorStore.getState().dirty
    if (dirty && !window.confirm('Running a scenario replaces the canvas with the example network. Continue?')) return
    setBusy(true)
    try {
      const result = await api.runScenario(id)
      setRun(result)
      useEditorStore.getState().replaceTopology(result.topology)
      refit()
      const events = useEventStore.getState()
      const pings = result.steps.flatMap((s) => (s.ping ? [s.ping] : []))
      useSimulationStore.setState((s) => ({ history: [...pings.reverse(), ...s.history].slice(0, 40) }))
      useUiStore.getState().setView('lab')
      events.log('scenario', `Scenario started: ${result.title}`)
      for (const step of result.steps) {
        if (step.ping) events.logPing(step.ping)
        if (step.route_changes) {
          events.log('link_state_changed', step.title)
          events.logRouteChanges(step.route_changes)
        }
        if (step.dhcp?.success) events.log('dhcp_lease_allocated', step.summary)
      }
      const firstPing = result.steps.find((s) => s.ping)?.ping
      if (firstPing) useSimulationStore.getState().show(firstPing)
    } catch (e) {
      toast.error('Scenario failed', e instanceof ApiError ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  if (run) {
    return (
      <section>
        <button type="button" onClick={() => setRun(null)} className="mb-2 flex items-center gap-1 text-xs text-neutral-600 hover:text-neutral-800">
          <ArrowLeft className="size-3" /> All scenarios
        </button>
        <h2 className="text-sm font-semibold text-neutral-900">{run.title}</h2>
        <p className="mt-1 text-xs leading-relaxed text-neutral-600">{run.description}</p>
        <ol className="mt-3 flex flex-col gap-1.5">
          {run.steps.map((step, i) => {
            const Icon = step.ok ? CheckCircle2 : XCircle
            return (
              <li key={i}>
                <button
                  type="button"
                  disabled={!step.ping}
                  onClick={() => step.ping && useSimulationStore.getState().show(step.ping)}
                  className={`w-full rounded-lg border border-neutral-200 bg-white p-2 text-left ${step.ping ? 'hover:border-neutral-400' : 'cursor-default'}`}
                >
                  <span className="flex items-center gap-1.5 text-xs font-medium text-neutral-900">
                    <Icon className={`size-3.5 shrink-0 ${step.ok ? 'text-emerald-600' : 'text-rose-600'}`} />
                    {i + 1}. {step.title}
                  </span>
                  <span className="mt-0.5 block text-xs text-neutral-600">{step.summary}</span>
                  {step.route_changes?.slice(0, 6).map((c) => (
                    <span key={`${c.router_id}-${c.prefix}`} className="mt-0.5 block font-mono text-xs text-sky-700">
                      {c.router} {c.prefix}: {c.old?.next_hop ?? (c.old ? 'conn' : '—')} → {c.new?.next_hop ?? (c.new ? 'conn' : 'removed')}
                    </span>
                  ))}
                  {step.dhcp?.steps.map((d, j) => (
                    <span key={j} className="mt-0.5 block text-xs text-neutral-700">
                      <b className="font-mono text-sky-700">{d.message}</b> {d.explanation}
                    </span>
                  ))}
                  {step.ping && <span className="mt-1 block text-xs text-emerald-700">Click to replay trace</span>}
                </button>
              </li>
            )
          })}
        </ol>
      </section>
    )
  }

  return (
    <section>
      <h2 className="panel-title">Scenarios</h2>
      <button type="button" className="btn mb-2 w-full justify-center text-xs" onClick={loadExample}>
        <Map className="size-3.5" /> Load Pakistan network
      </button>
      <ul className="flex flex-col gap-1">
        {list.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              disabled={busy}
              onClick={() => void start(s.id)}
              title={s.description}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-neutral-700 hover:bg-neutral-200"
            >
              <PlayCircle className="size-3.5 shrink-0 text-emerald-600" />
              {s.title}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
