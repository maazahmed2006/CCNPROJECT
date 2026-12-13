import { useReactFlow } from '@xyflow/react'
import {
  Download,
  FilePlus2,
  FolderOpen,
  Pencil,
  Redo2,
  RefreshCw,
  Save,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { ProjectDialog } from '../../components/Dialog'
import { useEditorStore } from '../../stores/editorStore'
import { useProjectStore } from '../../stores/projectStore'
import { toast } from '../../stores/toastStore'
import { TOPOLOGY_VERSION, type Topology } from '../../types/topology'

type DialogMode = null | 'create' | 'create-from-current' | 'rename'

const DISCARD_PROMPT = 'You have unsaved changes. Discard them?'

/** Window event that triggers the same save flow as the Save button (used by Ctrl+S). */
export const SAVE_EVENT = 'paknet:save'

export function ProjectBar() {
  const project = useEditorStore((s) => s.project)
  const dirty = useEditorStore((s) => s.dirty)
  const canUndo = useEditorStore((s) => s.past.length > 0)
  const canRedo = useEditorStore((s) => s.future.length > 0)
  const undo = useEditorStore((s) => s.undo)
  const redo = useEditorStore((s) => s.redo)
  const projects = useProjectStore((s) => s.projects)
  const busy = useProjectStore((s) => s.busy)
  const store = useProjectStore.getState
  const [dialog, setDialog] = useState<DialogMode>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const { fitView } = useReactFlow()

  const refit = () => setTimeout(() => void fitView({ padding: 80, maxZoom: 1.2, duration: 300 }), 50)
  const confirmDiscard = () => !dirty || window.confirm(DISCARD_PROMPT)

  const openProject = async (id: number) => {
    if (id === project?.id || !confirmDiscard()) return
    if (await store().open(id)) refit()
  }

  const save = async () => {
    if (!project) {
      setDialog('create-from-current')
      return
    }
    await store().save()
  }

  const saveRef = useRef(save)
  saveRef.current = save
  useEffect(() => {
    const onSave = () => {
      if (useProjectStore.getState().busy === null) void saveRef.current()
    }
    window.addEventListener(SAVE_EVENT, onSave)
    return () => window.removeEventListener(SAVE_EVENT, onSave)
  }, [])

  const reload = async () => {
    if (!confirmDiscard()) return
    if (await store().reload()) refit()
  }

  const remove = async () => {
    if (!project) return
    if (!window.confirm(`Delete project "${project.name}"? This cannot be undone.`)) return
    await store().remove(project.id)
  }

  const exportJson = () => {
    const topology = useEditorStore.getState().currentTopology()
    const blob = new Blob([JSON.stringify(topology, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(project?.name ?? 'paknet-topology').replace(/[^\w.-]+/g, '_')}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const importJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text()) as Partial<Topology>
      if (!Array.isArray(parsed.devices) || !Array.isArray(parsed.links)) {
        throw new Error('The file does not contain "devices" and "links" arrays.')
      }
      useEditorStore.getState().replaceTopology({
        version: parsed.version ?? TOPOLOGY_VERSION,
        devices: parsed.devices,
        links: parsed.links,
        layout: parsed.layout ?? {},
      })
      refit()
      toast.info('Topology imported', 'Save to validate it on the backend and store it in the project.')
    } catch (error) {
      toast.error('Import failed', error instanceof Error ? error.message : String(error))
    }
  }

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-neutral-200 bg-neutral-50 px-4">
      <div className="flex items-center gap-2.5 pr-2">
        <img src="/favicon.svg" alt="" className="size-7" />
        <div className="leading-tight">
          <p className="text-sm font-bold tracking-wide text-neutral-900">PakNet</p>
          <p className="text-xs text-neutral-500">Disaster response network lab</p>
        </div>
      </div>

      <div className="h-6 w-px bg-neutral-200" />

      <div className="flex items-center gap-1.5">
        <FolderOpen className="size-4 text-neutral-500" />
        <label htmlFor="project-picker" className="sr-only">
          Open project
        </label>
        <select
          id="project-picker"
          className="field w-56 py-1.5"
          value={project?.id ?? ''}
          onChange={(e) => e.target.value && void openProject(Number(e.target.value))}
        >
          <option value="" disabled>
            {projects.length ? 'Open a project…' : 'No saved projects'}
          </option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.device_count} devices)
            </option>
          ))}
        </select>
        {dirty && (
          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-xs font-medium text-amber-700" title="Unsaved changes">
            unsaved
          </span>
        )}
      </div>

      <div className="flex items-center gap-1">
        <IconButton label="New project" onClick={() => confirmDiscard() && setDialog('create')} icon={FilePlus2} />
        <IconButton label="Rename project" onClick={() => setDialog('rename')} icon={Pencil} disabled={!project} />
        <IconButton label="Delete project" onClick={remove} icon={Trash2} disabled={!project || busy !== null} />
      </div>

      <div className="h-6 w-px bg-neutral-200" />

      <div className="flex items-center gap-1">
        <IconButton label="Undo (Ctrl+Z)" onClick={undo} icon={Undo2} disabled={!canUndo} />
        <IconButton label="Redo (Ctrl+Y)" onClick={redo} icon={Redo2} disabled={!canRedo} />
        <IconButton label="Export topology as JSON" onClick={exportJson} icon={Download} />
        <IconButton label="Import topology from JSON" onClick={() => fileInput.current?.click()} icon={Upload} />
        <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" onChange={importJson} />
      </div>

      <div className="ml-auto flex items-center gap-2">
        <button type="button" className="btn" onClick={reload} disabled={!project || busy !== null}>
          <RefreshCw className={`size-4 ${busy === 'loading' ? 'animate-spin' : ''}`} /> Reload
        </button>
        <button type="button" className="btn-primary" onClick={save} disabled={busy !== null}>
          <Save className="size-4" /> {busy === 'saving' ? 'Saving…' : 'Save'}
        </button>
      </div>

      {dialog === 'create' && (
        <ProjectDialog
          title="New project"
          submitLabel="Create"
          note="Starts with an empty topology."
          busy={busy === 'creating'}
          onClose={() => setDialog(null)}
          onSubmit={async (name, description) => {
            if (await store().create(name, description)) setDialog(null)
          }}
        />
      )}
      {dialog === 'create-from-current' && (
        <ProjectDialog
          title="Save as new project"
          submitLabel="Create and save"
          note="No project is open. The current canvas will be stored in a new project."
          busy={busy === 'creating'}
          onClose={() => setDialog(null)}
          onSubmit={async (name, description) => {
            const topology = useEditorStore.getState().currentTopology()
            if (await store().create(name, description, topology)) setDialog(null)
          }}
        />
      )}
      {dialog === 'rename' && project && (
        <ProjectDialog
          title="Edit project"
          submitLabel="Save"
          initialName={project.name}
          initialDescription={project.description}
          busy={busy === 'saving'}
          onClose={() => setDialog(null)}
          onSubmit={async (name, description) => {
            if (await store().rename(name, description)) setDialog(null)
          }}
        />
      )}
    </header>
  )
}

function IconButton({
  label,
  icon: Icon,
  onClick,
  disabled,
}: {
  label: string
  icon: typeof Save
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button type="button" className="icon-btn" onClick={onClick} disabled={disabled} title={label} aria-label={label}>
      <Icon className="size-4" />
    </button>
  )
}
