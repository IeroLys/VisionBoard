"use client"

import { useEffect, useState } from "react"
import { createPortal } from "react-dom"

export function DialogShell({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: React.ReactNode
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        onClose()
      }
    }

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    document.addEventListener("keydown", onKey)

    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [onClose])

  if (typeof document === "undefined") return null

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-[clamp(0.75rem,2vw,1rem)] animate-in fade-in duration-150"
    >
      <div className="w-full max-w-[clamp(360px,40vw,480px)] bg-overcast-sky rounded-[clamp(18px,2vw,25px)] p-[clamp(1.5rem,3.5vw,2.5rem)] relative shadow-2xl animate-in zoom-in-95 duration-150">
        <button
          type="button"
          aria-label="Закрыть"
          onClick={(e) => {
            e.stopPropagation()
            onClose()
          }}
          className="absolute top-4 right-5 text-gray-500 hover:text-black transition-colors text-3xl font-light leading-none"
        >
          ×
        </button>

        <h2 className="text-[clamp(1.5rem,2.2vw,2rem)] leading-tight text-main-desaturated text-center font-['Inter'] font-normal tracking-tight mb-6">
          {title}
        </h2>

        {children}
      </div>
    </div>,
    document.body
  )
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = "Удалить",
  onConfirm,
  onClose,
}: {
  title: string
  message: React.ReactNode
  confirmLabel?: string
  onConfirm: () => Promise<string | void> | string | void
  onClose: () => void
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  const handleConfirm = async () => {
    setPending(true)
    setError("")
    try {
      const err = await onConfirm()
      if (err) setError(err)
      else onClose()
    } catch {
      setError("Что-то пошло не так. Попробуйте ещё раз")
    } finally {
      setPending(false)
    }
  }

  return (
    <DialogShell title={title} onClose={onClose}>
      <p className="text-center text-[clamp(0.95rem,1.3vw,1.15rem)] text-black font-['Inter'] font-light leading-snug">
        {message}
      </p>

      {error && (
        <p className="text-red-500 text-[clamp(0.8rem,1.05vw,1rem)] mt-3 text-center font-['Inter']">
          {error}
        </p>
      )}

      <div className="mt-8 flex gap-3">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onClose()
          }}
          className="flex-1 bg-white hover:bg-gray-50 text-black font-normal text-[clamp(0.9rem,1.2vw,1.15rem)] py-3 rounded-[clamp(14px,1.5vw,20px)] transition-colors"
        >
          Отмена
        </button>
        <button
          type="button"
          autoFocus
          disabled={pending}
          onClick={(e) => {
            e.stopPropagation()
            handleConfirm()
          }}
          className="flex-1 bg-red-500 hover:bg-red-600 text-white font-normal text-[clamp(0.9rem,1.2vw,1.15rem)] py-3 rounded-[clamp(14px,1.5vw,20px)] transition-colors disabled:opacity-60"
        >
          {pending ? "Удаление..." : confirmLabel}
        </button>
      </div>
    </DialogShell>
  )
}

export function RenameDialog({
  title,
  label,
  initialValue,
  onSubmit,
  onClose,
}: {
  title: string
  label: string
  initialValue: string
  onSubmit: (value: string) => Promise<string | void> | string | void
  onClose: () => void
}) {
  const [value, setValue] = useState(initialValue)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    e.stopPropagation()

    const trimmed = value.trim()
    if (!trimmed) {
      setError("Название не может быть пустым")
      return
    }
    if (trimmed === initialValue) {
      onClose()
      return
    }
    setPending(true)
    try {
      const err = await onSubmit(trimmed)
      if (err) setError(err)
      else onClose()
    } catch {
      setError("Не удалось сохранить. Попробуйте ещё раз")
    } finally {
      setPending(false)
    }
  }

  return (
    <DialogShell title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <label
          htmlFor="renameInput"
          className="block w-full text-center text-[clamp(1rem,1.4vw,1.375rem)] leading-snug text-black font-['Inter'] font-light mb-2"
        >
          {label}
        </label>
        <input
          id="renameInput"
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          value={value}
          maxLength={100}
          onChange={(e) => {
            setValue(e.target.value)
            setError("")
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.stopPropagation()
            }
          }}
          className="w-full text-[clamp(0.95rem,1.3vw,1.25rem)] text-gray-700 px-4 py-3 bg-white rounded-[clamp(14px,1.5vw,20px)] focus:outline-none focus:ring-2 focus:ring-main focus:border-transparent transition-all"
        />
        {error && (
          <p className="text-red-500 text-[clamp(0.8rem,1vw,1rem)] mt-1.5 text-center font-['Inter']">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          onClick={(e) => e.stopPropagation()}
          className="w-full mt-6 bg-[#6B78E5] hover:bg-[#5A67D8] text-white font-normal text-[clamp(1.1rem,1.5vw,1.4rem)] py-4 rounded-[clamp(14px,1.5vw,20px)] transition-colors duration-200 disabled:opacity-60"
        >
          {pending ? "Сохранение..." : "Сохранить"}
        </button>
      </form>
    </DialogShell>
  )
}