"use client"

import { useEffect, useState } from "react"
import { ArrowRight, UserRoundX } from "lucide-react"
import {
  generateInviteToken,
  getProjectMembers,
  removeProjectMember,
} from "@/lib/actions/projects"
import Image from "next/image"

type Member = {
  userId: string
  user: { id: string; name: string; email: string; image: string | null }
  role: "owner" | "editor" | "viewer"
}

export default function InviteModal({
  onClose,
  projectTitle = "Проект",
  projectId,
}: {
  onClose: () => void
  projectTitle?: string
  projectId: string
}) {
  const [link, setLink] = useState("")
  const [role, setRole] = useState<"editor" | "viewer">("editor")
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(false)
  const [membersLoading, setMembersLoading] = useState(true)
  const [error, setError] = useState("")
  const [members, setMembers] = useState<Member[]>([])

  useEffect(() => {
    getProjectMembers(projectId).then((result) => {
      if (result.ok) setMembers(result.data as Member[])
      else setError(result.error)
      setMembersLoading(false)
    })
  }, [projectId])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [onClose])

  const handleGenerate = async () => {
    setLoading(true)
    setError("")
    setLink("")
    const result = await generateInviteToken(projectId, role)
    if (result.ok) {
      setLink(`${window.location.origin}/invite?token=${result.data.token}`)
    } else {
      setError(result.error)
    }
    setLoading(false)
  }

  const handleCopy = async () => {
    await navigator.clipboard.writeText(link)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleRemove = async (member: Member) => {
    if (member.role === "owner") return
    const result = await removeProjectMember(projectId, member.userId)
    if (result.ok)
      setMembers((current) =>
        current.filter((item) => item.userId !== member.userId)
      )
    else setError(result.error)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-[clamp(0.75rem,2vw,1rem)] animate-in fade-in duration-150"
    >
      <div className="w-full max-w-[clamp(420px,46vw,580px)] bg-overcast-sky rounded-[clamp(18px,2vw,25px)] px-[clamp(1.25rem,2.5vw,2rem)] pb-[clamp(1.25rem,2.5vw,2rem)] pt-[clamp(1rem,2vw,1.5rem)] relative shadow-2xl">
        <div className="flex items-center justify-between border-b-2 border-main pb-3 mb-5">
          <h2 className="text-[clamp(1.35rem,1.9vw,1.75rem)] leading-tight text-main-desaturated font-['Inter'] font-normal tracking-tight truncate pr-4">
            {projectTitle}
          </h2>
          <button
            onClick={onClose}
            className="text-main hover:text-main-desaturated transition-colors shrink-0"
            title="Закрыть"
          >
            <ArrowRight size={28} />
          </button>
        </div>

        <div className="mb-6 flex flex-col gap-3">
          <label
            htmlFor="invite-role"
            className="text-[clamp(1rem,1.35vw,1.25rem)] text-black font-['Inter']"
          >
            Роль по ссылке
          </label>
          <select
            id="invite-role"
            value={role}
            onChange={(event) => {
              setRole(event.target.value as "editor" | "viewer")
              setLink("")
            }}
            className="w-full rounded-[15px] border-2 border-main bg-white px-4 py-3 text-[clamp(0.9rem,1.15vw,1.05rem)] text-black"
          >
            <option value="editor">Участник — может редактировать</option>
            <option value="viewer">Наблюдатель — только просмотр</option>
          </select>
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="rounded-[15px] bg-[#6B78E5] px-5 py-3 text-[clamp(0.9rem,1.15vw,1.05rem)] text-white disabled:opacity-60"
          >
            {loading ? "Создаём ссылку…" : "Создать ссылку"}
          </button>
          {link && (
            <div className="flex gap-3">
              <input
                type="text"
                value={link}
                readOnly
                className="min-w-0 flex-1 rounded-[15px] border-2 border-main bg-white px-4 py-3 text-[clamp(0.85rem,1.1vw,1rem)] text-black"
              />
              <button
                onClick={handleCopy}
                className="rounded-[15px] border-2 border-main bg-white px-4 text-[clamp(0.85rem,1.1vw,1rem)] text-black"
              >
                {copied ? "Скопировано" : "Копировать"}
              </button>
            </div>
          )}
          {error && (
            <p className="text-center text-[clamp(0.75rem,0.95vw,0.875rem)] text-red-500">
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-[clamp(1rem,1.35vw,1.25rem)] text-black font-['Inter']">
            Участники проекта:
          </label>

          <div className="bg-white rounded-[15px] max-h-[clamp(150px,22vh,200px)] overflow-y-auto scrollbar-hide border-2 border-transparent">
            {membersLoading ? (
              <p className="p-6 text-center text-gray-500">
                Загружаем участников…
              </p>
            ) : members.length === 0 ? (
              <div className="p-6 text-center min-h-[100px] flex items-center justify-center">
                <p className="text-[clamp(0.85rem,1.1vw,1rem)] text-black font-['Inter']">
                  Здесь пока никого нет, поделитесь
                  <br />
                  ссылкой для приглашения
                </p>
              </div>
            ) : (
              <ul className="flex flex-col">
                {members.map((member) => (
                  <li
                    key={member.userId}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors cursor-default shrink-0 border-b border-gray-100 last:border-0"
                  >
                    <div className="w-10 h-10 rounded-full bg-main flex items-center justify-center text-white text-lg font-bold shrink-0 overflow-hidden relative">
                      {member.user.image ? (
                        <Image
                          src={member.user.image}
                          alt={member.user.name}
                          fill
                          className="object-cover"
                        />
                      ) : (
                        member.user.name?.charAt(0).toUpperCase() || "?"
                      )}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[clamp(0.9rem,1.1vw,1rem)] text-black font-['Inter'] truncate">
                        {member.user.name}
                      </span>
                      <span className="text-[clamp(0.7rem,0.85vw,0.75rem)] text-gray-500 font-['Inter'] truncate">
                        {member.role === "owner"
                          ? "Владелец"
                          : member.role === "editor"
                          ? "Участник · редактирование"
                          : "Наблюдатель · просмотр"}{" "}
                        · {member.user.email}
                      </span>
                    </div>
                    {member.role !== "owner" && (
                      <button
                        onClick={() => handleRemove(member)}
                        aria-label={`Удалить ${member.user.name}`}
                        title="Удалить с доски"
                        className="ml-auto rounded-full p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                      >
                        <UserRoundX size={18} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <p className="text-[clamp(0.75rem,0.95vw,0.875rem)] text-center text-gray-400 mt-4 font-['Inter']">
          Ссылки можно отправлять повторно. Удалённый участник потеряет доступ.
        </p>
      </div>
    </div>
  )
}