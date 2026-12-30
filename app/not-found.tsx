import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export default function NotFound() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-gray-50 px-[clamp(1rem,3vw,3rem)] py-[clamp(1rem,3vh,2.5rem)]">
      <div className="w-full max-w-[clamp(420px,42vw,560px)] rounded-[clamp(18px,2vw,25px)] border border-main bg-white p-[clamp(1.5rem,4vw,2.75rem)] text-center shadow-sm">
        <p className="text-[clamp(3rem,6vw,4.75rem)] leading-none font-['Inter'] font-light text-main-desaturated">
          404
        </p>
        <h1 className="mt-4 font-['Inter'] text-[clamp(1.4rem,2vw,1.9rem)] font-normal tracking-tight text-main-desaturated">
          Страница не найдена
        </h1>
        <p className="mt-2 font-['Inter'] text-[clamp(0.95rem,1.2vw,1.15rem)] font-light text-gray-500">
          Возможно, она была удалена или у вас нет к ней доступа.
        </p>
        <Link
          href="/"
          className="mt-[clamp(1.25rem,3vh,2rem)] inline-flex w-full items-center justify-center gap-2 rounded-[clamp(14px,1.5vw,20px)] bg-[#6B78E5] py-[clamp(0.6rem,1.3vh,0.9rem)] text-[clamp(1rem,1.3vw,1.2rem)] font-normal text-white transition-colors hover:bg-[#5A67D8]"
        >
          <ArrowLeft size={20} />
          К моим проектам
        </Link>
      </div>
    </div>
  )
}