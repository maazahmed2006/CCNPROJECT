import { create } from 'zustand'
import type { ErrorDetail } from '../types/topology'

export type ToastKind = 'success' | 'error' | 'info'

export interface Toast {
  id: number
  kind: ToastKind
  title: string
  message?: string
  details?: ErrorDetail[]
}

interface ToastState {
  toasts: Toast[]
  push: (toast: Omit<Toast, 'id'>) => number
  dismiss: (id: number) => void
}

let nextId = 1

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (toast) => {
    const id = nextId++
    set({ toasts: [...get().toasts, { ...toast, id }].slice(-5) })
    const timeout = toast.kind === 'error' ? (toast.details?.length ? 12000 : 7000) : 3500
    setTimeout(() => get().dismiss(id), timeout)
    return id
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}))

export const toast = {
  success: (title: string, message?: string) => useToastStore.getState().push({ kind: 'success', title, message }),
  info: (title: string, message?: string) => useToastStore.getState().push({ kind: 'info', title, message }),
  error: (title: string, message?: string, details?: ErrorDetail[]) =>
    useToastStore.getState().push({ kind: 'error', title, message, details }),
}
