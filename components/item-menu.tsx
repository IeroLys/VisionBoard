"use client"

import { LogOut, MoreHorizontal, Pencil, Trash2 } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { ConfirmDialog, RenameDialog } from "@/components/dialog"

/**
 * "..." button with a dropdown (rename / delete). Safe to render inside a
 * <Link>: clicks are stopped so they don't trigger navigation.
 */
export default function ItemMenu({
  itemTitle,
  kind,
  onRename,
  onDelete,
  onLeave,
}: {
  itemTitle: string
  /** Labels for the item type, e.g. { one: "проект", accusative: "проект" }. */
  kind: {
    label: string
    renameTitle: string
    deleteTitle: string
    deleteWarning?: string
  }
  /** Return an error message to keep the dialog open. */
  onRename?: (title: string) => Promise<string | void>
  onDelete?: () => Promise<string | void>
  onLeave?: () => Promise<string | void>
}) {
  const [open, setOpen] = useState(false)
  const [dialog, setDialog] = useState<"rename" | "delete" | "leave" | null>(
    null
  )
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", close)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", close)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  const stop = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const openDialog = (which: "rename" | "delete" | "leave") => {
    setOpen(false)
    setDialog(which)
  }

  return (
    <>
      <div ref={ref} className="relative shrink-0" onClick={stop}>
        <button
          type="button"
          aria-label={`Действия: ${itemTitle}`}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className={`rounded-[10px] p-2 text-black shadow-sm transition-colors ${
            open ? "bg-gray-100" : "bg-white hover:bg-gray-50"
          }`}
        >
          <MoreHorizontal size={20} />
        </button>

        {open && (
          <div
            role="menu"
            className="absolute top-full right-0 z-20 mt-2 min-w-47.5 animate-in overflow-hidden rounded-[12px] bg-white py-1 shadow-lg ring-1 ring-black/5 duration-100 zoom-in-95 fade-in"
          >
            {onRename && (
              <button
                type="button"
                role="menuitem"
                onClick={() => openDialog("rename")}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] text-black transition-colors hover:bg-overcast-sky"
              >
                <Pencil size={16} className="text-main-desaturated" />
                Переименовать
              </button>
            )}
            {onLeave && (
              <button
                type="button"
                role="menuitem"
                onClick={() => openDialog("leave")}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] text-black transition-colors hover:bg-overcast-sky"
              >
                <LogOut size={16} className="text-main-desaturated" />
                Покинуть доску
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                role="menuitem"
                onClick={() => openDialog("delete")}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] text-red-600 transition-colors hover:bg-red-50"
              >
                <Trash2 size={16} />
                Удалить
              </button>
            )}
          </div>
        )}
      </div>

      {dialog === "rename" && onRename && (
        <RenameDialog
          title={kind.renameTitle}
          label={`Новое название ${kind.label}:`}
          initialValue={itemTitle}
          onSubmit={onRename}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === "delete" && onDelete && (
        <ConfirmDialog
          title={kind.deleteTitle}
          message={
            <>
              Вы уверены, что хотите удалить «
              <span className="font-normal">{itemTitle}</span>»?
              {kind.deleteWarning && (
                <span className="mt-2 block text-[15px] text-gray-500">
                  {kind.deleteWarning}
                </span>
              )}
            </>
          }
          onConfirm={onDelete}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === "leave" && onLeave && (
        <ConfirmDialog
          title="Покинуть доску?"
          message={
            <>
              Вы потеряете доступ к доске «
              <span className="font-normal">{itemTitle}</span>».
            </>
          }
          confirmLabel="Покинуть"
          onConfirm={onLeave}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  )
}
