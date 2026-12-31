"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { LogOut } from "lucide-react"

import { authClient } from "@/lib/auth-client"

export default function LogoutButton() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const handleLogout = async () => {
    if (isLoading) return
    setIsLoading(true)
    try {
      await authClient.signOut()
      router.replace("/login")
      router.refresh()
    } catch {
      setIsLoading(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isLoading}
      aria-label="Выйти"
      title="Выйти"
      className="rounded-[15px] bg-white p-[clamp(0.5rem,1vh,0.75rem)] text-black shadow-sm transition-shadow hover:text-main-desaturated hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
    >
      <LogOut className="h-[clamp(1.5rem,3vh,2.375rem)] w-[clamp(1.5rem,3vh,2.375rem)]" />
    </button>
  )
}