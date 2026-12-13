import { CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { useEditorStore } from '../stores/editorStore'
import { useToastStore, type ToastKind } from '../stores/toastStore'

const STYLE: Record<ToastKind, { icon: typeof Info; ring: string; tone: string }> = {
  success: { icon: CheckCircle2, ring: 'border-emerald-500/40', tone: 'text-emerald-700' },
  error: { icon: XCircle, ring: 'border-rose-500/40', tone: 'text-rose-700' },
  info: { icon: Info, ring: 'border-sky-500/40', tone: 'text-sky-700' },
}

export function Toasts() {
  const toasts = useToastStore((s) => s.toasts)
  const dismiss = useToastStore((s) => s.dismiss)
  const topology = useEditorStore((s) => s.topology)
  const select = useEditorStore((s) => s.select)

  /** Backend error details carry an entity ID; clicking one selects that device or link. */
  const focus = (entityId: string) => {
    if (topology.devices.some((d) => d.id === entityId)) select({ kind: 'device', id: entityId })
    else if (topology.links.some((l) => l.id === entityId)) select({ kind: 'link', id: entityId })
  }

  return (
    <div aria-live="polite" className="pointer-events-none fixed right-4 top-16 z-40 flex w-96 flex-col gap-2">
      {toasts.map((t) => {
        const { icon: Icon, ring, tone } = STYLE[t.kind]
        return (
          <div
            key={t.id}
            role={t.kind === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto rounded-xl border ${ring} bg-white/95 p-3 shadow-xl backdrop-blur`}
          >
            <div className="flex items-start gap-2.5">
              <Icon className={`mt-0.5 size-4 shrink-0 ${tone}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-neutral-900">{t.title}</p>
                {t.message && <p className="mt-0.5 text-xs text-neutral-600">{t.message}</p>}
                {t.details && t.details.length > 0 && (
                  <ul className="mt-2 flex max-h-40 flex-col gap-1 overflow-y-auto">
                    {t.details.map((d, i) => (
                      <li key={i} className="text-xs">
                        {d.entity_id ? (
                          <button
                            type="button"
                            onClick={() => focus(d.entity_id!)}
                            className="text-left text-rose-800 underline decoration-rose-500/40 underline-offset-2 hover:text-rose-900"
                          >
                            {d.message}
                          </button>
                        ) : (
                          <span className="text-rose-800">
                            {d.location?.length ? <code className="mr-1 text-neutral-500">{d.location.join('.')}</code> : null}
                            {d.message}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="rounded p-0.5 text-neutral-500 hover:bg-neutral-200 hover:text-neutral-800"
                aria-label="Dismiss notification"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
