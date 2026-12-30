"use client"

import { useState } from "react"
import { joinProjectByToken } from "@/lib/actions/projects"

export default function InviteJoinButton({ token }: { token: string }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  const handleJoin = async () => {
    setPending(true)
    setError("")

    try {
      const result = await joinProjectByToken(token)
      if (result.ok && result.data) {
        window.location.href = `/project/${result.data}`
      } else {
        setError(result.error || "Не удалось присоединиться")
      }
    } catch {
      setError("Ошибка при присоединении")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col items-center mt-6 gap-2">
      <button
        onClick={handleJoin}
        disabled={pending}
        className="px-[clamp(1.25rem,2.5vw,2rem)] py-[clamp(0.5rem,1.1vh,0.8rem)] bg-white text-black text-[clamp(1rem,1.4vw,1.3rem)] font-['Inter'] rounded-[15px] border-2 border-main hover:bg-gray-50 transition-colors shadow-sm disabled:opacity-60"
      >
        {pending ? "Присоединение..." : "Присоединиться"}
      </button>
      {error && (
        <p className="text-red-500 text-[clamp(0.75rem,0.95vw,0.9rem)] font-['Inter']">
          {error}
        </p>
      )}
    </div>
  )
}