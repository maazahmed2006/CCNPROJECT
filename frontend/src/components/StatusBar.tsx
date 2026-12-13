import { useEditorStore } from '../stores/editorStore'
import { useProjectStore } from '../stores/projectStore'

const BACKEND_LABEL = {
  checking: { text: 'Checking backend…', dot: 'bg-amber-600' },
  online: { text: 'Backend online', dot: 'bg-emerald-600' },
  offline: { text: 'Backend offline', dot: 'bg-rose-500' },
} as const

function formatTime(iso: string) {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString()
}

export function StatusBar() {
  const backend = useProjectStore((s) => s.backend)
  const health = useProjectStore((s) => s.health)
  const deviceCount = useEditorStore((s) => s.topology.devices.length)
  const linkCount = useEditorStore((s) => s.topology.links.length)
  const linksDown = useEditorStore((s) => s.topology.links.filter((l) => l.status === 'down').length)
  const project = useEditorStore((s) => s.project)
  const label = BACKEND_LABEL[backend]

  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 border-t border-neutral-200 bg-neutral-50 px-4 text-xs text-neutral-500">
      <span className="flex items-center gap-1.5" data-testid="backend-status">
        <span className={`size-2 rounded-full ${label.dot}`} />
        {label.text}
        {health && backend === 'online' && <span className="text-neutral-400">v{health.version}</span>}
      </span>
      <span>{deviceCount} devices</span>
      <span>
        {linkCount} links{linksDown > 0 && <span className="text-rose-600"> ({linksDown} down)</span>}
      </span>
      <span className="ml-auto">
        {project ? `Last saved ${formatTime(project.updatedAt)}` : 'Not saved to a project'}
      </span>
      <span className="text-neutral-400">All network data is simulated.</span>
    </footer>
  )
}
