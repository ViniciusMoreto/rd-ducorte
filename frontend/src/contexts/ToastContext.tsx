import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

export interface ToastItem { id: number; message: string; type: 'success' | 'error' | 'info' }

interface ToastCtx { push: (message: string, type?: ToastItem['type']) => void }

const Ctx = createContext<ToastCtx>({ push: () => {} })

export function useToast() { return useContext(Ctx) }

let nextId = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const push = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = nextId++
    setToasts((t) => [...t, { id, message, type }])
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500)
  }, [])
  const value = useMemo(() => ({ push }), [push])
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toast-wrap" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>{t.message}</div>
        ))}
      </div>
    </Ctx.Provider>
  )
}
