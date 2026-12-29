"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { LogOut, Plus, ChevronDown, ChevronUp, Users, Home } from "lucide-react"
import Link from "next/link"
import TodoCard, { type TodoTask } from "@/components/todo-card"
import ItemMenu from "@/components/item-menu"
import ProjectDescription from "@/components/ProjectDescription"
import InviteModal from "@/components/InviteModal"
import CreateCanvasModal from "@/components/create-canvas"
import { updateProjectDescription } from "@/lib/actions/projects"
import { pluralRu } from "@/lib/format"
import { ConfirmDialog } from "@/components/dialog"
import { leaveProject } from "@/lib/actions/projects"
import CanvasPreview from "@/components/CanvasPreview"
import type { CanvasData } from "@/db/schema"

import {
  createCanvas,
  deleteCanvas,
  renameCanvas,
} from "@/lib/actions/canvases"

type Canvas = { id: string; title: string; tasks: TodoTask[]; data?: CanvasData | null }

export default function ProjectForm({
  id,
  title,
  description = "",
  currentRole,
  memberCount,
  initialCanvases = [],
}: {
  id: string
  title?: string
  description?: string
  currentRole: "owner" | "editor" | "viewer"
  memberCount: number
  initialCanvases?: Canvas[]
}) {
  const router = useRouter()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isInviteOpen, setIsInviteOpen] = useState(false)
  const [isLeaveConfirmOpen, setIsLeaveConfirmOpen] = useState(false)
  const [canvs, setCanvs] = useState<Canvas[]>(initialCanvases)
  const [showAll, setShowAll] = useState(false)
  
  const canEdit = currentRole !== "viewer"
  const isOwner = currentRole === "owner"
  const roleLabel =
    currentRole === "owner"
      ? "Владелец"
      : currentRole === "editor"
        ? "Участник · может редактировать"
        : "Наблюдатель · только просмотр"

  const handleLeaveProject = async () => {
    const result = await leaveProject(id)
    if (!result.ok) return result.error
    router.replace("/")
    router.refresh()
  }

  const handleCreateCanvas = async (canvasName: string) => {
    const result = await createCanvas(id, canvasName)
    if (!result.ok) return result.error
    const { id: canvasId, title } = result.data
    setCanvs((prev) => [...prev, { id: canvasId, title, tasks: [] }])
    setIsModalOpen(false)
  }

  const handleRenameCanvas = async (canvasId: string, newTitle: string) => {
    const result = await renameCanvas(canvasId, newTitle)
    if (!result.ok) return result.error
    setCanvs((prev) =>
      prev.map((c) =>
        c.id === canvasId ? { ...c, title: result.data.title } : c
      )
    )
  }

  const handleDeleteCanvas = async (canvasId: string) => {
    const result = await deleteCanvas(canvasId)
    if (!result.ok) return result.error
    setCanvs((prev) => prev.filter((c) => c.id !== canvasId))
  }

  const visibleCanvs = showAll ? canvs : canvs.slice(0, 2)
  const showViewAllButton = canvs.length >= 3 && !showAll

  return (
    <div className="flex min-h-screen flex-col items-center bg-gray-50 px-4 py-12">
      <div className="flex w-full max-w-275 flex-col gap-6">
        {/* ШАПКА */}
        <div className="flex w-full items-center justify-between gap-4 rounded-[20px] bg-overcast-sky p-6 md:p-8">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="truncate font-['Inter'] text-[30px] leading-tight font-normal tracking-tight text-main-desaturated md:text-[34px]">
              {title ?? "Проект"}
            </h1>
            <p className="text-sm text-main-desaturated/80">
              {memberCount}{" "}
              {pluralRu(memberCount, ["участник", "участника", "участников"])} ·{" "}
              {roleLabel}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {isOwner && (
              <button
                onClick={() => setIsInviteOpen(true)}
                className="rounded-[15px] bg-white p-3 text-black shadow-sm transition-shadow hover:text-main-desaturated hover:shadow-md"
                title="Пригласить участников"
                aria-label="Пригласить участников"
              >
                <Users size={28} />
              </button>
            )}
            {!isOwner && (
              <button
                onClick={() => setIsLeaveConfirmOpen(true)}
                className="flex items-center gap-2 rounded-[15px] bg-white px-4 py-3 text-black shadow-sm transition-shadow hover:text-main-desaturated hover:shadow-md"
                title="Покинуть доску"
                aria-label="Покинуть доску"
              >
                <LogOut size={22} />
                <span className="hidden sm:inline">Покинуть</span>
              </button>
            )}

            <Link
              href="/"
              className="rounded-[15px] bg-white p-3 text-black shadow-sm transition-shadow hover:text-main-desaturated hover:shadow-md"
              title="На главную"
              aria-label="На главную"
            >
              <Home size={28} />
            </Link>
          </div>
        </div>

        {/* ОПИСАНИЕ */}
        <ProjectDescription
          initialDescription={description}
          readOnly={!canEdit}
          onSave={async (next) => {
            const result = await updateProjectDescription(id, next)
            return result.ok ? undefined : result.error
          }}
        />

        {/* ХОЛСТЫ */}
        <div className="flex min-h-125 w-full flex-col justify-center rounded-[20px] border border-main bg-white p-8">
          {canvs.length === 0 ? (
            <div className="flex flex-col items-center justify-center">
              <p className="mb-6 text-center font-['Inter'] text-[26px] leading-snug font-light text-main-desaturated">
                {canEdit ? (
                  <>
                    У вас пока нет холстов,
                    <br />
                    создать?
                  </>
                ) : (
                  "В этом проекте пока нет холстов"
                )}
              </p>
              {canEdit && (
                <button
                  onClick={() => setIsModalOpen(true)}
                  aria-label="Создать холст"
                  className="group flex h-35 w-35 items-center justify-center rounded-full bg-[#E6F0FF] text-main-desaturated transition-colors hover:bg-[#d4e5fc]"
                >
                  <Plus
                    size={80}
                    strokeWidth={1.5}
                    className="transition-transform group-hover:scale-110"
                  />
                </button>
              )}
            </div>
          ) : (
            <div className="flex w-full flex-col gap-4">
              <div className={`w-full ${showAll ? "max-h-125 overflow-y-auto pr-2" : ""}`}>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {visibleCanvs.map((canvas) => {
                    console.log("CANVAS DATA:", canvas.id, canvas.title, canvas.data)
                    return (
                      <div
                        key={canvas.id}
                        onClick={() => router.push(`/canvas/${canvas.id}`)}
                        className="relative flex h-130 w-full cursor-pointer flex-col rounded-[15px] bg-overcast-sky p-4 transition-transform duration-200 hover:scale-[1.02]"
                      >
                        {/* Превью канвы как фон с отступами */}
                        <div className="absolute inset-4 overflow-hidden rounded-[10px] bg-white/50">
                          <CanvasPreview
                            data={canvas.data}
                            className="h-full w-full"
                          />
                        </div>
                        {/* Контент поверх превью */}
                        <div className="relative z-10 flex h-full flex-col">
                          <div className="mb-2 flex items-start justify-between gap-2">
                            <span className="block overflow-hidden font-['Inter'] text-[26px] font-light text-ellipsis whitespace-nowrap text-black">
                              {canvas.title}
                            </span>
                            {canEdit && (
                              <div onClick={(e) => e.stopPropagation()}>
                                <ItemMenu
                                  itemTitle={canvas.title}
                                  kind={{
                                    label: "холста",
                                    renameTitle: "Переименование",
                                    deleteTitle: "Удалить холст?",
                                    deleteWarning:
                                      "Все задачи холста будут удалены без возможности восстановления.",
                                  }}
                                  onRename={(newTitle) =>
                                    handleRenameCanvas(canvas.id, newTitle)
                                  }
                                  onDelete={() => handleDeleteCanvas(canvas.id)}
                                />
                              </div>
                            )}
                          </div>
                          <div className="mt-auto flex min-h-0 flex-1 flex-col justify-end overflow-hidden">
                            <TodoCard
                              canvasId={canvas.id}
                              initialTasks={canvas.tasks}
                              readOnly={!canEdit}
                            />
                          </div>
                        </div>
                      </div>
                    )
                  })}

                  {!showAll && canEdit && (
                    <div className="flex h-130 w-full flex-col gap-2">
                      <button
                        onClick={() => setIsModalOpen(true)}
                        aria-label="Создать холст"
                        className="group flex h-full w-full flex-col items-center justify-center rounded-[15px] bg-overcast-sky transition-colors hover:bg-[#c2ddf8]"
                      >
                        <div className="flex h-17.5 w-17.5 items-center justify-center rounded-full bg-white shadow-sm transition-transform group-hover:scale-105">
                          <Plus
                            size={40}
                            className="text-main-desaturated"
                            strokeWidth={2}
                          />
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {showViewAllButton && (
                <div className="flex w-full flex-col gap-3">
                  <button
                    onClick={() => setShowAll(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-overcast-sky py-3 font-['Inter'] text-[16px] font-normal text-main-desaturated transition-colors hover:bg-[#c2ddf8]"
                  >
                    Посмотреть все холсты ({canvs.length})
                    <ChevronDown size={20} />
                  </button>
                </div>
              )}

              {showAll && (
                <div className="mt-4 flex w-full flex-col gap-3">
                  {canEdit && (
                    <button
                      onClick={() => setIsModalOpen(true)}
                      className="w-full rounded-[10px] bg-[#6B78E5] py-3 text-[18px] font-normal text-white transition-colors duration-200 hover:bg-[#5A67D8]"
                    >
                      Создать холст
                    </button>
                  )}
                  <button
                    onClick={() => setShowAll(false)}
                    className="flex w-full items-center justify-center gap-2 rounded-[10px] py-2 font-['Inter'] text-[16px] font-normal text-gray-500 transition-colors hover:text-main-desaturated"
                  >
                    Скрыть
                    <ChevronUp size={20} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* МОДАЛКИ */}
      {isModalOpen && (
        <CreateCanvasModal
          onClose={() => setIsModalOpen(false)}
          onCreate={handleCreateCanvas}
          existingCanvs={canvs.map((p) => p.title)}
        />
      )}

      {isInviteOpen && isOwner && (
        <InviteModal
          onClose={() => setIsInviteOpen(false)}
          projectTitle={title ?? "Проект"}
          projectId={id}
        />
      )}
      {isLeaveConfirmOpen && !isOwner && (
        <ConfirmDialog
          title="Покинуть доску?"
          message={
            <>
              Вы потеряете доступ к доске «
              <span className="font-normal">{title ?? "Проект"}</span>».
            </>
          }
          confirmLabel="Покинуть"
          onConfirm={handleLeaveProject}
          onClose={() => setIsLeaveConfirmOpen(false)}
        />
      )}
    </div>
  )
}