import Link from "next/link"
import LoginForm from "@/components/authForms/LoginForm"

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-[clamp(1rem,2.5vh,1.75rem)] text-center font-['Inter'] text-[clamp(1.75rem,2.8vw,2.4rem)] leading-tight font-normal tracking-tight text-main-desaturated">
        Вход
      </h1>
      <LoginForm />
      <div className="mt-[clamp(1rem,2.5vh,1.75rem)] flex flex-row items-center justify-center gap-1.5">
        <span className="font-['Inter'] text-[clamp(0.95rem,1.3vw,1.25rem)] font-light text-black">
          Еще нет аккаунта?
        </span>
        <Link
          href="/register"
          className="font-['Inter'] text-[clamp(0.95rem,1.3vw,1.25rem)] font-light text-main-desaturated hover:underline"
        >
          Зарегистрироваться
        </Link>
      </div>
    </>
  )
}