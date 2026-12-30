import Link from "next/link"
import RegisterForm from "@/components/authForms/RegisterForm"

export default function RegisterPage() {
  return (
    <>
      <h1 className="mb-[clamp(0.75rem,2vh,1.5rem)] text-center font-['Inter'] text-[clamp(1.75rem,2.8vw,2.4rem)] leading-tight font-normal tracking-tight text-main-desaturated">
        Регистрация
      </h1>
      <RegisterForm />
      <div className="mt-[clamp(0.75rem,2vh,1.5rem)] flex flex-row items-center justify-center gap-1.5">
        <span className="font-['Inter'] text-[clamp(0.9rem,1.25vw,1.2rem)] font-light text-black">
          Уже есть аккаунт?
        </span>
        <Link
          href="/login"
          className="font-['Inter'] text-[clamp(0.9rem,1.25vw,1.2rem)] font-light text-main-desaturated hover:underline"
        >
          Войти
        </Link>
      </div>
    </>
  )
}