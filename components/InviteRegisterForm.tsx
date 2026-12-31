"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff } from "lucide-react"
import { authClient } from "@/lib/auth-client"

export default function InviteRegisterForm({ inviteToken }: { inviteToken?: string }) {
  const router = useRouter()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !email.trim() || !password.trim()) {
      setError("Пожалуйста, заполните все поля")
      return
    }
    if (password.length < 6) {
      setError("Пароль должен содержать минимум 6 символов")
      return
    }

    setPending(true)
    setError("")

    try {
      const { error: authError } = await authClient.signUp.email({
        email,
        password,
        name,
      })

      if (authError) {
        setError(authError.message || "Ошибка регистрации")
        return
      }

      router.push(inviteToken ? `/invite?token=${encodeURIComponent(inviteToken)}` : "/")
      router.refresh()
    } catch {
      setError("Произошла ошибка при регистрации")
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-[clamp(0.65rem,1.4vh,1rem)] text-left">
      <div>
        <label
          htmlFor="name"
          className="block text-[clamp(1rem,1.4vw,1.35rem)] text-black font-['Inter'] font-light mb-1 ml-2"
        >
          Введите имя:
        </label>
        <input
          id="name"
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setError("")
          }}
          className="w-full text-[clamp(0.95rem,1.2vw,1.15rem)] text-black px-[clamp(0.75rem,1.2vw,1.1rem)] py-[clamp(0.5rem,1vh,0.8rem)] bg-white rounded-[clamp(14px,1.5vw,20px)] border-2 border-main focus:outline-none focus:ring-2 focus:ring-main focus:border-transparent transition-all"
        />
      </div>

      <div>
        <label
          htmlFor="email"
          className="block text-[clamp(1rem,1.4vw,1.35rem)] text-black font-['Inter'] font-light mb-1 ml-2"
        >
          Введите email:
        </label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setError("")
          }}
          className="w-full text-[clamp(0.95rem,1.2vw,1.15rem)] text-black px-[clamp(0.75rem,1.2vw,1.1rem)] py-[clamp(0.5rem,1vh,0.8rem)] bg-white rounded-[clamp(14px,1.5vw,20px)] border-2 border-main focus:outline-none focus:ring-2 focus:ring-main focus:border-transparent transition-all"
        />
      </div>

      <div>
        <label
          htmlFor="password"
          className="block text-[clamp(1rem,1.4vw,1.35rem)] text-black font-['Inter'] font-light mb-1 ml-2"
        >
          Придумайте пароль:
        </label>
        <div className="relative">
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setError("")
            }}
            className="w-full text-[clamp(0.95rem,1.2vw,1.15rem)] text-black px-[clamp(0.75rem,1.2vw,1.1rem)] py-[clamp(0.5rem,1vh,0.8rem)] pr-12 bg-white rounded-[clamp(14px,1.5vw,20px)] border-2 border-main focus:outline-none focus:ring-2 focus:ring-main focus:border-transparent transition-all"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-main transition-colors"
          >
            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>
      </div>

      {error && (
        <p className="text-red-500 text-[clamp(0.8rem,1vw,0.95rem)] text-center font-['Inter']">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full mt-2 bg-[#6B78E5] hover:bg-[#5A67D8] text-white font-normal text-[clamp(1.1rem,1.6vw,1.55rem)] py-[clamp(0.5rem,1.1vh,0.8rem)] rounded-[clamp(14px,1.5vw,20px)] transition-colors duration-200 disabled:opacity-60"
      >
        {pending ? "Регистрация..." : "Зарегистрироваться"}
      </button>
    </form>
  )
}