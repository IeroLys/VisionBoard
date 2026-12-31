"use client"

import { useEffect, useState } from "react"

export default function AddTaskModal({
  onClose,
  onAdd,
}: {
  onClose: () => void
  onAdd: (title: string) => Promise<string | void> | string | void
}) {
  const [title, setTitle] = useState("")
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [onClose])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    event.stopPropagation()

    const trimmedName = title.trim()

    if (!trimmedName) {
      setError("Пожалуйста, введите название задачи")
      return
    }

    setPending(true)
    try {
      const serverError = await onAdd(trimmedName)
      if (serverError) {
        setError(serverError)
      } else {
        onClose()
      }
    } catch {
      setError("Не удалось сохранить. Попробуйте ещё раз")
    } finally {
      setPending(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        e.stopPropagation()
        if (e.target === e.currentTarget) {
          e.stopPropagation()
          onClose()
        }
      }}
      onClick={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-[clamp(0.75rem,2vw,1rem)] animate-in fade-in duration-150"
    >
      <div
        className="w-full max-w-[clamp(360px,40vw,480px)] bg-overcast-sky rounded-[clamp(18px,2vw,25px)] p-[clamp(1.5rem,3.5vw,2.5rem)] relative shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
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

        <h1 className="text-[clamp(1.75rem,2.6vw,2.4rem)] leading-tight text-main-desaturated text-center font-['Inter'] font-normal tracking-tight mb-6">
          Новая задача
        </h1>

        <form onSubmit={handleSubmit} className="flex flex-col gap-2">
          <label
            htmlFor="taskName"
            className="block w-full text-center text-[clamp(1.1rem,1.6vw,1.5rem)] leading-snug text-black font-['Inter'] font-light mb-2"
          >
            Введите задачу:
          </label>

          <input
            autoFocus
            maxLength={100}
            id="taskName"
            name="taskName"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value)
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
            className="w-full mt-6 disabled:opacity-60 bg-[#6B78E5] hover:bg-[#5A67D8] text-white font-normal text-[clamp(1.1rem,1.5vw,1.4rem)] py-4 rounded-[clamp(14px,1.5vw,20px)] transition-colors duration-200"
          >
            {pending ? "Добавление..." : "Добавить"}
          </button>
        </form>
      </div>
    </div>
  )
}