import { create } from 'zustand'
import { api } from '../api/client'
import type { Analysis, ConfigIssue } from '../types/topology'
import { useEditorStore } from './editorStore'

interface AnalysisState {
  analysis: Analysis | null
  pending: boolean
}

export const useAnalysisStore = create<AnalysisState>(() => ({ analysis: null, pending: false }))

const DEBOUNCE_MS = 350
let timer: ReturnType<typeof setTimeout> | undefined
let requestId = 0

async function run() {
  const id = ++requestId
  useAnalysisStore.setState({ pending: true })
  try {
    const analysis = await api.analyze(useEditorStore.getState().currentTopology())
    if (id === requestId) useAnalysisStore.setState({ analysis, pending: false })
  } catch {
    // Structural problems (422) or backend offline: keep the last result; save reports details.
    if (id === requestId) useAnalysisStore.setState({ pending: false })
  }
}

/** Re-analyzes on every topology change (debounced). Returns an unsubscribe function. */
export function startAnalysis(): () => void {
  void run()
  const unsubscribe = useEditorStore.subscribe((state, prev) => {
    if (state.topology === prev.topology) return
    clearTimeout(timer)
    timer = setTimeout(() => void run(), DEBOUNCE_MS)
  })
  return () => {
    clearTimeout(timer)
    unsubscribe()
  }
}

export function issuesForDevice(analysis: Analysis | null, deviceId: string): ConfigIssue[] {
  return analysis?.issues.filter((i) => i.device_id === deviceId) ?? []
}

export function issuesForLink(analysis: Analysis | null, linkId: string): ConfigIssue[] {
  return analysis?.issues.filter((i) => i.link_id === linkId) ?? []
}
