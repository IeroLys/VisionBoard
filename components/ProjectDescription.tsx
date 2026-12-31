"use client"

import { useState } from "react"
import { ChevronDown, ChevronUp, Pencil, Check, X } from "lucide-react"

export default function ProjectDescription({
  initialDescription = "",
  onSave,
  readOnly = false,
}: {
  initialDescription?: string
  onSave?: (description: string) => Promise<string | void>
  readOnly?: boolean
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [description, setDescription] = useState(initialDescription)
  const [isEditing, setIsEditing] = useState(false)
  const [tempDescription, setTempDescription] = useState(initialDescription)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState("")

  const handleSave = async () => {
    const previous = description
    const next = tempDescription.trim()
    setDescription(next)
    setIsEditing(false)
    setError("")
    if (!onSave) return

    setIsSaving(true)
    try {
      const err = await onSave(next)
      if (err) {
        setDescription(previous)
        setError(err)
      }
    } catch {
      setDescription(previous)
      setError("Не удалось сохранить описание. Попробуйте ещё раз")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="w-full overflow-hidden rounded-[15px] border border-main/20 bg-white shadow-sm">
      <div className="flex w-full items-center justify-between p-[clamp(0.75rem,1.4vw,1rem)]">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex-1 text-left text-main-desaturated transition-opacity hover:opacity-80"
        >
          <span className="font-['Inter'] text-[clamp(1.15rem,1.6vw,1.375rem)] font-normal">
            Описание
          </span>
        </button>

        <div className="flex items-center gap-2">
          {isOpen && !isEditing && !readOnly && (
            <button
              disabled={isSaving}
              onClick={() => {
                setTempDescription(description)
                setIsEditing(true)
              }}
              className="p-1 text-gray-400 transition-colors hover:text-main-desaturated"
              aria-label="Редактировать описание"
              title="Редактировать"
            >
              <Pencil className="h-[clamp(1rem,1.3vw,1.25rem)] w-[clamp(1rem,1.3vw,1.25rem)]" />
            </button>
          )}

          <button
            onClick={() => setIsOpen(!isOpen)}
            className="p-1 text-main-desaturated transition-opacity hover:opacity-80"
            aria-label={isOpen ? "Свернуть" : "Развернуть"}
          >
            {isOpen ? (
              <ChevronUp className="h-[clamp(1.25rem,1.5vw,1.5rem)] w-[clamp(1.25rem,1.5vw,1.5rem)]" />
            ) : (
              <ChevronDown className="h-[clamp(1.25rem,1.5vw,1.5rem)] w-[clamp(1.25rem,1.5vw,1.5rem)]" />
            )}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="border-t border-gray-100 p-[clamp(0.75rem,1.4vw,1rem)] pt-0">
          {isEditing ? (
            <div className="flex flex-col gap-2">
              <textarea
                value={tempDescription}
                onChange={(e) => setTempDescription(e.target.value)}
                maxLength={2000}
                autoFocus
                className="min-h-[clamp(80px,12vh,120px)] w-full resize-none rounded-[10px] bg-gray-50 p-3 font-['Inter'] text-[clamp(0.95rem,1.2vw,1.25rem)] text-black focus:ring-2 focus:ring-main focus:outline-none"
                placeholder="Введите описание проекта..."
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setIsEditing(false)
                    setTempDescription(description)
                  }}
                  className="flex items-center gap-1 px-3 py-2 font-['Inter'] text-[clamp(0.85rem,1.05vw,1rem)] text-gray-500 transition-colors hover:text-black"
                >
                  <X className="h-4 w-4" /> Отмена
                </button>
                <button
                  onClick={handleSave}
                  className="flex items-center gap-1 rounded-[10px] bg-[#6B78E5] px-3 py-2 font-['Inter'] text-[clamp(0.85rem,1.05vw,1rem)] text-white transition-colors hover:bg-[#5A67D8]"
                >
                  <Check className="h-4 w-4" /> Сохранить
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {error && (
                <p
                  role="alert"
                  className="pt-2 font-['Inter'] text-[clamp(0.85rem,1.05vw,1rem)] text-red-500"
                >
                  {error}
                </p>
              )}
              {description ? (
                <p className="pt-2 font-['Inter'] text-[clamp(0.95rem,1.2vw,1.15rem)] whitespace-pre-wrap text-black">
                  {description}
                </p>
              ) : (
                <p className="pt-2 font-['Inter'] text-[clamp(0.95rem,1.2vw,1.15rem)] text-gray-400 italic">
                  Описание пока не добавлено
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}