import { useEffect, useRef, useState, type FormEvent } from 'react'

interface ProjectDialogProps {
  title: string
  submitLabel: string
  initialName?: string
  initialDescription?: string
  note?: string
  busy?: boolean
  onSubmit: (name: string, description: string) => void
  onClose: () => void
}

export function ProjectDialog({
  title,
  submitLabel,
  initialName = '',
  initialDescription = '',
  note,
  busy,
  onSubmit,
  onClose,
}: ProjectDialogProps) {
  const [name, setName] = useState(initialName)
  const [description, setDescription] = useState(initialDescription)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.select()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const trimmed = name.trim()
  const error = trimmed.length > 100 ? 'Name must be 100 characters or fewer.' : null

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (trimmed && !error) onSubmit(trimmed, description.trim())
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-50/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        onSubmit={submit}
        className="w-full max-w-md rounded-2xl border border-neutral-300 bg-white p-5 shadow-2xl"
      >
        <h2 id="dialog-title" className="text-base font-semibold text-neutral-900">
          {title}
        </h2>
        {note && <p className="mt-1 text-xs text-neutral-600">{note}</p>}
        <div className="mt-4 flex flex-col gap-3">
          <div>
            <label htmlFor="project-name" className="field-label">
              Project name
            </label>
            <input
              id="project-name"
              ref={inputRef}
              className={`field ${error ? 'field-error' : ''}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Islamabad HQ lab"
              autoFocus
            />
            {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
          </div>
          <div>
            <label htmlFor="project-description" className="field-label">
              Description <span className="text-neutral-400">(optional)</span>
            </label>
            <textarea
              id="project-description"
              className="field min-h-20 resize-y"
              value={description}
              maxLength={2000}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={!trimmed || !!error || busy}>
            {busy ? 'Working…' : submitLabel}
          </button>
        </div>
      </form>
    </div>
  )
}
