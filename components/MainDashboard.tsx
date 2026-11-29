"use client"

import { Camera, Settings, Plus, ChevronDown, ChevronUp } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import LogoutButton from "@/components/LogoutButton"
import CreateBoardModal from "@/components/create-project"
import ItemMenu from "@/components/item-menu"
import {
  createProject,
  deleteProject,
  leaveProject,
  renameProject,
} from "@/lib/actions/projects"
import { formatDateRu, pluralRu } from "@/lib/format"

type Project = {
  id: string
  title: string
  canvasCount?: number
  memberCount?: number
  role?: "owner" | "editor" | "viewer"
  createdAt?: string
}

export default function MainDashboard({
  initialProjects = [],
  userName,
}: {
  initialProjects?: Project[]
  userName?: string
}) {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [projects, setProjects] = useState<Project[]>(initialProjects)
  const [showAll, setShowAll] = useState(false)

  const handleCreateProject = async (projectName: string) => {
    const result = await createProject(projectName)
    if (!result.ok) return result.error
    const { id, title, createdAt } = result.data
    setProjects((prev) => [
      ...prev,
      {
        id,
        title,
        canvasCount: 0,
        memberCount: 1,
        role: "owner",
        createdAt: new Date(createdAt).toISOString(),
      },
    ])
    setIsModalOpen(false)
  }

  const handleRenameProject = async (projectId: string, title: string) => {
    const result = await renameProject(projectId, title)
    if (!result.ok) return result.error
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId ? { ...p, title: result.data.title } : p
      )
    )
  }

  const handleDeleteProject = async (projectId: string) => {
    const result = await deleteProject(projectId)
    if (!result.ok) return result.error
    setProjects((prev) => prev.filter((p) => p.id !== projectId))
  }

  const handleLeaveProject = async (projectId: string) => {
    const result = await leaveProject(projectId)
    if (!result.ok) return result.error
    setProjects((prev) => prev.filter((p) => p.id !== projectId))
  }

  const visibleProjects = showAll ? projects : projects.slice(0, 3)

  return (
    <div className="flex min-h-screen flex-col items-center bg-gray-50 px-4 py-12">
      <div className="flex w-full max-w-275 flex-col gap-8">
        <div className="flex flex-col items-stretch gap-6 md:flex-row">
          <div className="mx-auto flex h-40 w-40 shrink-0 items-center justify-center rounded-[20px] border border-main bg-white md:mx-0">
            <button
              className="text-gray-800 transition-colors hover:text-main"
              aria-label="Сменить аватар"
            >
              <Camera size={56} strokeWidth={1.5} />
            </button>
          </div>

          <div className="flex flex-1 items-center justify-between rounded-[20px] bg-overcast-sky p-8">
            <div className="flex flex-col gap-2">
              <h1 className="font-['Inter'] text-[34px] leading-tight font-normal tracking-tight text-main-desaturated">
                Vision Board
              </h1>
              <Link
                href="/user"
                className="font-['Inter'] text-[24px] font-light text-black hover:underline"
              >
                {userName || "Имя пользователя"}
              </Link>
            </div>

            <div className="flex items-center gap-3">
              <button
                aria-label="Настройки"
                title="Настройки"
                className="rounded-[15px] bg-white p-3 text-black shadow-sm transition-shadow hover:text-main-desaturated hover:shadow-md"
              >
                <Settings size={38} />
              </button>
              <LogoutButton />
            </div>
          </div>
        </div>

        <div className="flex min-h-125 w-full flex-col justify-center rounded-[20px] border border-main bg-white p-8">
          {projects.length === 0 ? (
            <div className="flex flex-col items-center justify-center">
              <p className="mb-6 text-center font-['Inter'] text-[26px] leading-snug font-light text-main-desaturated">
                У вас пока нет проектов,
                <br />
                начать работу?
              </p>
              <button
                onClick={() => setIsModalOpen(true)}
                aria-label="Создать проект"
                className="group flex h-35 w-35 items-center justify-center rounded-full bg-[#E6F0FF] text-main-desaturated transition-colors hover:bg-[#d4e5fc]"
              >
                <Plus
                  size={80}
                  strokeWidth={1.5}
                  className="transition-transform group-hover:scale-110"
                />
              </button>
            </div>
          ) : (
            <div className="flex w-full flex-col items-center gap-4">
              <div
                className={`grid w-full max-w-225 grid-cols-1 gap-4 pr-2 md:grid-cols-2 ${showAll ? "max-h-100 overflow-y-auto pb-4" : ""}`}
              >
                {visibleProjects.map((project) =>
                  (() => {
                    const role = project.role ?? "owner"
                    const roleLabel =
                      role === "owner"
                        ? "Мой проект · владелец"
                        : role === "editor"
                          ? "Участвую · могу редактировать"
                          : "Участвую · только просмотр"
                    return (
                      <Link
                        key={project.id}
                        href={`/project/${project.id}`}
                        className="group flex h-40 cursor-pointer items-start justify-between gap-3 rounded-[15px] bg-overcast-sky p-6 transition-colors hover:bg-[#c2ddf8] focus-visible:ring-2 focus-visible:ring-main focus-visible:outline-none"
                      >
                        <div className="flex h-full min-w-0 flex-col justify-between">
                          <span className="origin-left truncate font-['Inter'] text-[26px] font-light text-black transition-transform duration-200 group-hover:scale-105">
                            {project.title}
                          </span>
                          <span className="font-['Inter'] text-[14px] text-main-desaturated">
                            {roleLabel}
                            {project.memberCount !== undefined &&
                              ` · ${project.memberCount} ${pluralRu(project.memberCount, ["участник", "участника", "участников"])}`}
                          </span>
                          <span className="font-['Inter'] text-[17px] text-main-desaturated/80">
                            {project.canvasCount !== undefined &&
                              `${project.canvasCount} ${pluralRu(project.canvasCount, ["холст", "холста", "холстов"])}`}
                            {project.canvasCount !== undefined &&
                              project.createdAt &&
                              " · "}
                            {project.createdAt &&
                              `создан ${formatDateRu(project.createdAt)}`}
                          </span>
                        </div>

                        <div onClick={(e) => e.stopPropagation()}>
                          <ItemMenu
                            itemTitle={project.title}
                            kind={{
                              label: "проекта",
                              renameTitle: "Переименование",
                              deleteTitle: "Удалить проект?",
                              deleteWarning:
                                "Все холсты и задачи проекта будут удалены без возможности восстановления.",
                            }}
                            onRename={
                              role !== "viewer"
                                ? (title) =>
                                    handleRenameProject(project.id, title)
                                : undefined
                            }
                            onDelete={
                              role === "owner"
                                ? () => handleDeleteProject(project.id)
                                : undefined
                            }
                            onLeave={
                              role !== "owner"
                                ? () => handleLeaveProject(project.id)
                                : undefined
                            }
                          />
                        </div>
                      </Link>
                    )
                  })()
                )}

                {!showAll && (
                  <button
                    onClick={() => setIsModalOpen(true)}
                    aria-label="Создать проект"
                    className="group flex h-40 items-center justify-center rounded-[15px] bg-overcast-sky transition-colors hover:bg-[#c2ddf8]"
                  >
                    <div className="flex h-17.5 w-17.5 items-center justify-center rounded-full bg-white shadow-sm transition-transform group-hover:scale-105">
                      <Plus
                        size={40}
                        className="text-main-desaturated"
                        strokeWidth={2}
                      />
                    </div>
                  </button>
                )}
              </div>

              <div className="flex w-full max-w-225 flex-col gap-3">
                {projects.length > 3 && !showAll && (
                  <button
                    onClick={() => setShowAll(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-overcast-sky py-3 font-['Inter'] text-[16px] font-normal text-main-desaturated transition-colors hover:bg-[#c2ddf8]"
                  >
                    Посмотреть все проекты ({projects.length})
                    <ChevronDown size={20} />
                  </button>
                )}

                {showAll && (
                  <>
                    <button
                      onClick={() => setIsModalOpen(true)}
                      className="w-full rounded-[10px] bg-[#6B78E5] py-3 text-[18px] font-normal text-white transition-colors duration-200 hover:bg-[#5A67D8]"
                    >
                      Создать проект
                    </button>

                    <button
                      onClick={() => setShowAll(false)}
                      className="flex w-full items-center justify-center gap-2 rounded-[10px] py-2 font-['Inter'] text-[16px] font-normal text-gray-500 transition-colors hover:text-main-desaturated"
                    >
                      Скрыть
                      <ChevronUp size={20} />
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {isModalOpen && (
        <CreateBoardModal
          onClose={() => setIsModalOpen(false)}
          onCreate={handleCreateProject}
          existingProjects={projects.map((p) => p.title)}
        />
      )}
    </div>
  )
}
