import { create } from 'zustand'

export type View = 'lab' | 'dashboard'

export const useUiStore = create<{ view: View; setView: (view: View) => void }>((set) => ({
  view: 'lab',
  setView: (view) => set({ view }),
}))
