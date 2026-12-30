"use client"

import { Settings, Plus, ChevronDown, ChevronUp } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import LogoutButton from "@/components/LogoutButton"
import CreateBoardModal from "@/components/create-project"
import ItemMenu from "@/components/item-menu"
import ProfileAvatar from "@/components/ProfileAvatar"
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
  userImage = null,
}: {
  initialProjects?: Project[]
  userName?: string
  userImage?: string | null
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
    <div className="flex min-h-[100dvh] w-full flex-col items-center bg-gray-50 px-[clamp(1rem,3vw,3rem)] pt-[clamp(2rem,5vh,4rem)] pb-[clamp(1rem,2.5vh,2.5rem)]">
      <div className="flex w-full max-w-[clamp(1000px,80vw,1800px)] flex-col gap-[clamp(1rem,2.5vh,2.5rem)]">
        <div className="flex flex-col items-stretch gap-[clamp(0.75rem,1.5vw,1.5rem)] md:flex-row">
          <ProfileAvatar
            initialImage={userImage}
            userName={userName || "Пользователь"}
            size={150}
            shape="square"
            className="mx-auto shrink-0 md:mx-0 [&>div]:!h-[clamp(100px,16vh,170px)] [&>div]:!w-[clamp(100px,16vh,170px)]"
          />

          <div className="flex flex-1 items-center justify-between rounded-[20px] bg-overcast-sky px-[clamp(1rem,2.5vw,2.5rem)] py-[clamp(0.75rem,2vh,2rem)]">
            <div className="flex flex-col gap-[clamp(0.25rem,0.6vh,0.5rem)]">
              <h1 className="font-['Inter'] text-[clamp(1.5rem,2.2vw,2.6rem)] leading-tight font-normal tracking-tight text-main-desaturated">
                Vision Board
              </h1>
              <span className="font-['Inter'] text-[clamp(1rem,1.5vw,1.75rem)] font-light text-black">
                {userName || "Имя пользователя"}
              </span>
            </div>

            <div className="flex items-center gap-[clamp(0.5rem,1vw,0.75rem)]">
              <button
                aria-label="Настройки"
                title="Настройки"
                className="rounded-[15px] bg-white p-[clamp(0.5rem,1vh,0.75rem)] text-black shadow-sm transition-shadow hover:text-main-desaturated hover:shadow-md"
              >
                <Settings className="h-[clamp(1.5rem,3vh,2.375rem)] w-[clamp(1.5rem,3vh,2.375rem)]" />
              </button>
              <LogoutButton />
            </div>
          </div>
        </div>

        <div className="flex min-h-[clamp(320px,55vh,650px)] w-full flex-col justify-center rounded-[20px] border border-main bg-white px-[clamp(1rem,2.5vw,2rem)] py-[clamp(0.75rem,2vh,2rem)]">
          {projects.length === 0 ? (
            <div className="flex flex-col items-center justify-center">
              <p className="mb-6 text-center font-['Inter'] text-[clamp(1.125rem,1.8vw,1.625rem)] leading-snug font-light text-main-desaturated">
                У вас пока нет проектов,
                <br /> начать работу?
              </p>
              <button
                onClick={() => setIsModalOpen(true)}
                aria-label="Создать проект"
                className="group flex h-[clamp(5rem,14vh,8.75rem)] w-[clamp(5rem,14vh,8.75rem)] items-center justify-center rounded-full bg-[#E6F0FF] text-main-desaturated transition-colors hover:bg-[#d4e5fc]"
              >
                <Plus
                  className="h-[clamp(2.5rem,7vh,5rem)] w-[clamp(2.5rem,7vh,5rem)] transition-transform group-hover:scale-110"
                  strokeWidth={1.5}
                />
              </button>
            </div>
          ) : (
            <div className="flex w-full flex-1 flex-col items-stretch justify-between gap-[clamp(0.75rem,1.5vh,1.25rem)]">
              <div
                className={`grid w-full flex-1 grid-cols-1 gap-[clamp(0.75rem,1.8vh,1.5rem)] md:grid-cols-2 ${showAll ? "max-h-[clamp(240px,42vh,520px)] overflow-y-auto pr-2" : ""}`}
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
                        className="group flex min-h-[clamp(110px,17vh,220px)] w-full cursor-pointer items-start justify-between gap-3 rounded-[15px] bg-overcast-sky p-[clamp(0.75rem,2vh,2rem)] transition-colors hover:bg-[#c2ddf8] focus-visible:ring-2 focus-visible:ring-main focus-visible:outline-none"
                      >
                        <div className="flex h-full min-w-0 flex-col justify-between gap-[clamp(0.25rem,1vh,0.75rem)]">
                          <span className="origin-left truncate font-['Inter'] text-[clamp(1.15rem,2vw,2.4rem)] font-light text-black transition-transform duration-200 group-hover:scale-105">
                            {project.title}
                          </span>
                          <span className="font-['Inter'] text-[clamp(0.8rem,1.15vw,1.35rem)] text-main-desaturated">
                            {roleLabel}
                            {project.memberCount !== undefined &&
                              ` · ${project.memberCount} ${pluralRu(project.memberCount, ["участник", "участника", "участников"])}`}
                          </span>
                          <span className="font-['Inter'] text-[clamp(0.85rem,1.3vw,1.5rem)] text-main-desaturated/80">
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
                    className="group flex min-h-[clamp(110px,17vh,220px)] w-full items-center justify-center rounded-[15px] bg-overcast-sky transition-colors hover:bg-[#c2ddf8]"
                  >
                    <div className="flex h-[clamp(2.5rem,6.5vh,4.75rem)] w-[clamp(2.5rem,6.5vh,4.75rem)] items-center justify-center rounded-full bg-white shadow-sm transition-transform group-hover:scale-105">
                      <Plus
                        className="h-[clamp(1.25rem,3.25vh,2.75rem)] w-[clamp(1.25rem,3.25vh,2.75rem)] text-main-desaturated"
                        strokeWidth={2}
                      />
                    </div>
                  </button>
                )}
              </div>

              <div className="flex w-full flex-col gap-[clamp(0.375rem,0.9vh,0.75rem)]">
                {projects.length > 3 && !showAll && (
                  <button
                    onClick={() => setShowAll(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-overcast-sky py-[clamp(0.4rem,1vh,0.75rem)] font-['Inter'] text-[clamp(0.8rem,1vw,1rem)] font-normal text-main-desaturated transition-colors hover:bg-[#c2ddf8]"
                  >
                    Посмотреть все проекты ({projects.length})
                    <ChevronDown className="h-5 w-5" />
                  </button>
                )}

                {showAll && (
                  <>
                    <button
                      onClick={() => setIsModalOpen(true)}
                      className="w-full rounded-[10px] bg-[#6B78E5] py-[clamp(0.4rem,1vh,0.75rem)] text-[clamp(0.9rem,1.1vw,1.125rem)] font-normal text-white transition-colors duration-200 hover:bg-[#5A67D8]"
                    >
                      Создать проект
                    </button>

                    <button
                      onClick={() => setShowAll(false)}
                      className="flex w-full items-center justify-center gap-2 rounded-[10px] py-[clamp(0.25rem,0.6vh,0.5rem)] font-['Inter'] text-[clamp(0.8rem,1vw,1rem)] font-normal text-gray-500 transition-colors hover:text-main-desaturated"
                    >
                      Скрыть
                      <ChevronUp className="h-5 w-5" />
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