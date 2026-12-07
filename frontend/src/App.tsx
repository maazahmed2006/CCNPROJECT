import { ReactFlowProvider } from '@xyflow/react'
import { useEffect } from 'react'
import { api } from './api/client'
import { StatusBar } from './components/StatusBar'
import { Toasts } from './components/Toasts'
import { DevicePalette } from './features/devices/DevicePalette'
import { Inspector } from './features/devices/Inspector'
import { ProjectBar, SAVE_EVENT } from './features/projects/ProjectBar'
import { TopologyCanvas } from './features/topology/TopologyCanvas'
import { useEditorStore } from './stores/editorStore'
import { lastProjectId, rememberProject, useProjectStore } from './stores/projectStore'
import { startAnalysis } from './stores/analysisStore'
import { toast } from './stores/toastStore'

const HEALTH_INTERVAL_MS = 10_000

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

function useStartup() {
  useEffect(() => {
    const projects = useProjectStore.getState()
    let cancelled = false

    void (async () => {
      await projects.checkHealth()
      try {
        const catalog = await api.deviceTypes()
        if (!cancelled) useEditorStore.getState().setCatalog(catalog)
      } catch {
        if (!cancelled) toast.error('Backend unavailable', 'Start the backend on port 8000, then refresh this page.')
        return
      }
      await projects.refreshProjects()
      if (cancelled) return
      const last = lastProjectId()
      if (!last) return
      if (useProjectStore.getState().projects.some((p) => p.id === last)) await projects.open(last)
      else rememberProject(null) // the remembered project was deleted
    })()

    const timer = setInterval(() => void useProjectStore.getState().checkHealth(), HEALTH_INTERVAL_MS)
    const stopAnalysis = startAnalysis()
    return () => {
      cancelled = true
      clearInterval(timer)
      stopAnalysis()
    }
  }, [])
}

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      const editor = useEditorStore.getState()
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault()
        // ProjectBar owns the save flow (it may need to ask for a project name first).
        window.dispatchEvent(new Event(SAVE_EVENT))
        return
      }
      if (isTyping(e.target)) return
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault()
        editor.undo()
      } else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        e.preventDefault()
        editor.redo()
      } else if (e.key === 'Escape') {
        editor.select(null)
      }
    }
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (useEditorStore.getState().dirty) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
  }, [])
}

export default function App() {
  useStartup()
  useShortcuts()

  return (
    <ReactFlowProvider>
      <div className="flex h-screen flex-col bg-slate-950 text-slate-200">
        <ProjectBar />
        <div className="flex min-h-0 flex-1">
          <DevicePalette />
          <main className="min-w-0 flex-1">
            <TopologyCanvas />
          </main>
          <Inspector />
        </div>
        <StatusBar />
        <Toasts />
      </div>
    </ReactFlowProvider>
  )
}
