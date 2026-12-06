"use client"

import { useState } from "react"
import { ChevronDown, ChevronUp, Pencil, Check, X } from "lucide-react"

export default function ProjectDescription({
  initialDescription = "",
  onSave,
  readOnly = false,
}: {
  initialDescription?: string
  /** Persists the description. Return an error message to roll back. */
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
    // Optimistic update: show the new text right away, roll back on error.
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
      {/* Шапка панели */}
      <div className="flex w-full items-center justify-between p-4">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex-1 text-left text-main-desaturated transition-opacity hover:opacity-80"
        >
          <span className="font-['Inter'] text-[22px] font-normal">
            Описание
          </span>
        </button>

        <div className="flex items-center gap-2">
          {/* Кнопка редактирования (только когда панель открыта и не в режиме редактирования) */}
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
              <Pencil size={20} />
            </button>
          )}

          {/* Кнопка сворачивания/разворачивания */}
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="p-1 text-main-desaturated transition-opacity hover:opacity-80"
            aria-label={isOpen ? "Свернуть" : "Развернуть"}
          >
            {isOpen ? <ChevronUp size={24} /> : <ChevronDown size={24} />}
          </button>
        </div>
      </div>

      {/* Содержимое (раскрывается) */}
      {isOpen && (
        <div className="border-t border-gray-100 p-4 pt-0">
          {isEditing ? (
            <div className="flex flex-col gap-2">
              <textarea
                value={tempDescription}
                onChange={(e) => setTempDescription(e.target.value)}
                maxLength={2000}
                autoFocus
                className="min-h-25 w-full resize-none rounded-[10px] bg-gray-50 p-3 font-['Inter'] text-[20px] text-black focus:ring-2 focus:ring-main focus:outline-none"
                placeholder="Введите описание проекта..."
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setIsEditing(false)
                    setTempDescription(description)
                  }}
                  className="flex items-center gap-1 px-3 py-2 font-['Inter'] text-[16px] text-gray-500 transition-colors hover:text-black"
                >
                  <X size={18} /> Отмена
                </button>
                <button
                  onClick={handleSave}
                  className="flex items-center gap-1 rounded-[10px] bg-[#6B78E5] px-3 py-2 font-['Inter'] text-[16px] text-white transition-colors hover:bg-[#5A67D8]"
                >
                  <Check size={18} /> Сохранить
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {error && (
                <p
                  role="alert"
                  className="pt-2 font-['Inter'] text-[16px] text-red-500"
                >
                  {error}
                </p>
              )}
              {description ? (
                <p className="pt-2 font-['Inter'] text-[18px] whitespace-pre-wrap text-black">
                  {description}
                </p>
              ) : (
                <p className="pt-2 font-['Inter'] text-[18px] text-gray-400 italic">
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
