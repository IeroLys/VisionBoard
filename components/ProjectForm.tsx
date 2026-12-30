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
import { updateProjectDescription, leaveProject } from "@/lib/actions/projects"
import { pluralRu } from "@/lib/format"
import { ConfirmDialog } from "@/components/dialog"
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
    <div className="flex min-h-[100dvh] w-full flex-col items-center bg-gray-50 px-[clamp(1rem,3vw,3rem)] pt-[clamp(1.5rem,4vh,3rem)] pb-[clamp(1rem,2.5vh,2rem)]">
      <div className="flex w-full max-w-[clamp(1000px,80vw,1800px)] flex-col gap-[clamp(1rem,2.2vh,2rem)]">
        {/* Шапка */}
        <div className="flex w-full items-center justify-between gap-4 rounded-[20px] bg-overcast-sky px-[clamp(1rem,2.4vw,2.5rem)] py-[clamp(0.75rem,2vh,2rem)]">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="truncate font-['Inter'] text-[clamp(1.5rem,2.2vw,2.6rem)] leading-tight font-normal tracking-tight text-main-desaturated">
              {title ?? "Проект"}
            </h1>
            <p className="text-[clamp(0.8rem,1vw,1rem)] text-main-desaturated/80">
              {memberCount}{" "}
              {pluralRu(memberCount, ["участник", "участника", "участников"])} ·{" "}
              {roleLabel}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-[clamp(0.5rem,1vw,0.75rem)]">
            {isOwner && (
              <button
                onClick={() => setIsInviteOpen(true)}
                className="rounded-[15px] bg-white p-[clamp(0.5rem,1vh,0.75rem)] text-black shadow-sm transition-shadow hover:text-main-desaturated hover:shadow-md"
                title="Пригласить участников"
                aria-label="Пригласить участников"
              >
                <Users className="h-[clamp(1.25rem,2.2vw,2rem)] w-[clamp(1.25rem,2.2vw,2rem)]" />
              </button>
            )}
            {!isOwner && (
              <button
                onClick={() => setIsLeaveConfirmOpen(true)}
                className="flex items-center gap-2 rounded-[15px] bg-white px-[clamp(0.75rem,1.4vw,1.1rem)] py-[clamp(0.5rem,1vh,0.75rem)] text-black shadow-sm transition-shadow hover:text-main-desaturated hover:shadow-md"
                title="Покинуть доску"
                aria-label="Покинуть доску"
              >
                <LogOut className="h-[clamp(1rem,1.8vw,1.5rem)] w-[clamp(1rem,1.8vw,1.5rem)]" />
                <span className="hidden text-[clamp(0.8rem,1vw,1rem)] sm:inline">
                  Покинуть
                </span>
              </button>
            )}

            <Link
              href="/"
              className="rounded-[15px] bg-white p-[clamp(0.5rem,1vh,0.75rem)] text-black shadow-sm transition-shadow hover:text-main-desaturated hover:shadow-md"
              title="На главную"
              aria-label="На главную"
            >
              <Home className="h-[clamp(1.25rem,2.2vw,2rem)] w-[clamp(1.25rem,2.2vw,2rem)]" />
            </Link>
          </div>
        </div>

        <ProjectDescription
          initialDescription={description}
          readOnly={!canEdit}
          onSave={async (next) => {
            const result = await updateProjectDescription(id, next)
            return result.ok ? undefined : result.error
          }}
        />

        <div className="flex min-h-[clamp(320px,55vh,650px)] w-full flex-col justify-center rounded-[20px] border border-main bg-white px-[clamp(1rem,2.5vw,2rem)] py-[clamp(0.75rem,2vh,2rem)]">
          {canvs.length === 0 ? (
            <div className="flex flex-col items-center justify-center">
              <p className="mb-6 text-center font-['Inter'] text-[clamp(1.125rem,1.8vw,1.625rem)] leading-snug font-light text-main-desaturated">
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
                  className="group flex h-[clamp(5rem,14vh,8.75rem)] w-[clamp(5rem,14vh,8.75rem)] items-center justify-center rounded-full bg-[#E6F0FF] text-main-desaturated transition-colors hover:bg-[#d4e5fc]"
                >
                  <Plus
                    className="h-[clamp(2.5rem,7vh,5rem)] w-[clamp(2.5rem,7vh,5rem)] transition-transform group-hover:scale-110"
                    strokeWidth={1.5}
                  />
                </button>
              )}
            </div>
          ) : (
            <div className="flex w-full flex-col gap-[clamp(0.75rem,1.5vh,1.25rem)]">
              <div
                className={`w-full ${showAll ? "max-h-[clamp(320px,55vh,560px)] overflow-y-auto pr-2" : ""}`}
              >
                <div className="grid grid-cols-1 gap-[clamp(0.75rem,1.8vw,1.5rem)] md:grid-cols-2 lg:grid-cols-3">
                  {visibleCanvs.map((canvas) => (
                    <div
                      key={canvas.id}
                      onClick={() => router.push(`/canvas/${canvas.id}`)}
                      className="relative flex h-[clamp(340px,52vh,560px)] w-full cursor-pointer flex-col rounded-[15px] bg-overcast-sky p-[clamp(0.75rem,1.4vw,1rem)] transition-transform duration-200 hover:scale-[1.02]"
                    >
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <span className="block overflow-hidden font-['Inter'] text-[clamp(1.1rem,1.6vw,1.625rem)] font-light text-ellipsis whitespace-nowrap text-black">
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

                      <div className="relative flex-1">
                        <div
                          className="absolute inset-0 overflow-hidden rounded-[10px] bg-white"
                          style={{
                            backgroundImage:
                              "radial-gradient(circle, #d4d4d8 2px, transparent 1px)",
                            backgroundSize: "32px 32px",
                          }}
                        >
                          <CanvasPreview
                            data={canvas.data}
                            className="h-full w-full"
                          />
                        </div>

                        <div className="relative z-10 flex h-full flex-col justify-end">
                          <div className="rounded-t-[12px] bg-white/95 shadow-[0_-4px_12px_rgba(0,0,0,0.08)] backdrop-blur-sm">
                            <TodoCard
                              canvasId={canvas.id}
                              initialTasks={canvas.tasks}
                              readOnly={!canEdit}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}

                  {!showAll && canEdit && (
                    <div className="flex h-[clamp(340px,52vh,560px)] w-full flex-col gap-2">
                      <button
                        onClick={() => setIsModalOpen(true)}
                        aria-label="Создать холст"
                        className="group flex h-full w-full flex-col items-center justify-center rounded-[15px] bg-overcast-sky transition-colors hover:bg-[#c2ddf8]"
                      >
                        <div className="flex h-[clamp(2.5rem,6vh,4.75rem)] w-[clamp(2.5rem,6vh,4.75rem)] items-center justify-center rounded-full bg-white shadow-sm transition-transform group-hover:scale-105">
                          <Plus
                            className="h-[clamp(1.25rem,3vh,2.75rem)] w-[clamp(1.25rem,3vh,2.75rem)] text-main-desaturated"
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
                    className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-overcast-sky py-[clamp(0.5rem,1.1vh,0.75rem)] font-['Inter'] text-[clamp(0.85rem,1.05vw,1.1rem)] font-normal text-main-desaturated transition-colors hover:bg-[#c2ddf8]"
                  >
                    Посмотреть все холсты ({canvs.length})
                    <ChevronDown className="h-5 w-5" />
                  </button>
                </div>
              )}

              {showAll && (
                <div className="mt-4 flex w-full flex-col gap-3">
                  {canEdit && (
                    <button
                      onClick={() => setIsModalOpen(true)}
                      className="w-full rounded-[10px] bg-[#6B78E5] py-[clamp(0.5rem,1.1vh,0.75rem)] text-[clamp(0.95rem,1.2vw,1.25rem)] font-normal text-white transition-colors duration-200 hover:bg-[#5A67D8]"
                    >
                      Создать холст
                    </button>
                  )}
                  <button
                    onClick={() => setShowAll(false)}
                    className="flex w-full items-center justify-center gap-2 rounded-[10px] py-[clamp(0.35rem,0.8vh,0.5rem)] font-['Inter'] text-[clamp(0.85rem,1.05vw,1.1rem)] font-normal text-gray-500 transition-colors hover:text-main-desaturated"
                  >
                    Скрыть
                    <ChevronUp className="h-5 w-5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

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