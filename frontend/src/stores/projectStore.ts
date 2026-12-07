import { create } from 'zustand'
import { api, ApiError } from '../api/client'
import type { Health, ProjectSummary, Topology } from '../types/topology'
import { useEditorStore } from './editorStore'
import { toast } from './toastStore'

type BackendState = 'checking' | 'online' | 'offline'

interface ProjectState {
  projects: ProjectSummary[]
  backend: BackendState
  health: Health | null
  busy: null | 'loading' | 'saving' | 'creating' | 'deleting'

  checkHealth: () => Promise<void>
  refreshProjects: () => Promise<void>
  open: (id: number) => Promise<boolean>
  create: (name: string, description?: string, topology?: Topology) => Promise<boolean>
  save: () => Promise<boolean>
  reload: () => Promise<boolean>
  rename: (name: string, description: string) => Promise<boolean>
  remove: (id: number) => Promise<boolean>
}

const LAST_PROJECT_KEY = 'paknet.lastProjectId'

export function rememberProject(id: number | null) {
  try {
    if (id === null) localStorage.removeItem(LAST_PROJECT_KEY)
    else localStorage.setItem(LAST_PROJECT_KEY, String(id))
  } catch {
    // Storage can be unavailable (private mode); remembering the project is optional.
  }
}

export function lastProjectId(): number | null {
  try {
    const value = Number(localStorage.getItem(LAST_PROJECT_KEY))
    return Number.isInteger(value) && value > 0 ? value : null
  } catch {
    return null
  }
}

function reportError(title: string, error: unknown) {
  if (error instanceof ApiError) toast.error(title, error.message, error.details)
  else toast.error(title, error instanceof Error ? error.message : String(error))
}

export const useProjectStore = create<ProjectState>((set, get) => {
  /** Runs an API action with a busy flag; returns false if it failed. */
  const run = async (busy: ProjectState['busy'], title: string, action: () => Promise<void>): Promise<boolean> => {
    set({ busy })
    try {
      await action()
      return true
    } catch (error) {
      reportError(title, error)
      if (error instanceof ApiError && error.code === 'network_error') set({ backend: 'offline' })
      return false
    } finally {
      set({ busy: null })
    }
  }

  return {
    projects: [],
    backend: 'checking',
    health: null,
    busy: null,

    checkHealth: async () => {
      try {
        const health = await api.health()
        set({ health, backend: health.status === 'ok' ? 'online' : 'offline' })
      } catch {
        set({ health: null, backend: 'offline' })
      }
    },

    refreshProjects: async () => {
      try {
        set({ projects: await api.listProjects() })
      } catch (error) {
        reportError('Could not load projects', error)
      }
    },

    open: (id) =>
      run('loading', 'Could not open project', async () => {
        const project = await api.getProject(id)
        useEditorStore.getState().openProject(project)
        rememberProject(project.id)
      }),

    create: (name, description = '', topology) =>
      run('creating', 'Could not create project', async () => {
        const project = await api.createProject(name, description, topology)
        useEditorStore.getState().openProject(project)
        rememberProject(project.id)
        await get().refreshProjects()
        toast.success('Project created', `"${project.name}" is open.`)
      }),

    save: () =>
      run('saving', 'Save failed', async () => {
        const editor = useEditorStore.getState()
        if (!editor.project) throw new Error('Open or create a project before saving.')
        const saved = await api.saveTopology(editor.project.id, editor.currentTopology())
        const project = await api.getProject(editor.project.id)
        editor.markSaved(project, saved)
        await get().refreshProjects()
        toast.success('Topology saved', `${saved.devices.length} devices and ${saved.links.length} links stored.`)
      }),

    reload: () =>
      run('loading', 'Reload failed', async () => {
        const editor = useEditorStore.getState()
        if (!editor.project) return
        editor.openProject(await api.getProject(editor.project.id))
        toast.info('Reloaded from backend')
      }),

    rename: (name, description) =>
      run('saving', 'Rename failed', async () => {
        const editor = useEditorStore.getState()
        if (!editor.project) return
        const project = await api.updateProject(editor.project.id, { name, description })
        editor.renameOpenProject(project.name, project.description)
        await get().refreshProjects()
      }),

    remove: (id) =>
      run('deleting', 'Delete failed', async () => {
        await api.deleteProject(id)
        const editor = useEditorStore.getState()
        if (editor.project?.id === id) {
          editor.closeProject()
          rememberProject(null)
        }
        await get().refreshProjects()
        toast.info('Project deleted')
      }),
  }
})
