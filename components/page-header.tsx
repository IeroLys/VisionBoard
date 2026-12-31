import { Users, Home } from "lucide-react"
import Link from "next/link"

export default function PageHeader({
  homeHref = "/",
  title,
  subtitle,
  actions,
}: {
  homeHref?: string
  title: string
  subtitle?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <div className="w-full bg-overcast-sky rounded-[20px] px-[clamp(1rem,2.4vw,2.5rem)] py-[clamp(0.75rem,2vh,2rem)] flex items-center justify-between gap-4 min-h-[clamp(120px,16vh,170px)]">
      <div className="flex flex-col gap-3 min-w-0">
        <h1 className="text-[clamp(1.5rem,2.2vw,2.6rem)] leading-tight text-main-desaturated font-['Inter'] font-normal tracking-tight truncate">
          {title}
        </h1>

        {subtitle && (
          <div className="text-gray-600 text-[clamp(0.85rem,1.05vw,1rem)] font-['Inter'] font-light leading-snug">
            {subtitle}
          </div>
        )}
      </div>

      <div className="flex items-center gap-[clamp(0.5rem,1vw,0.75rem)] shrink-0">
        {actions ? (
          actions
        ) : (
          <>
            <button
              aria-label="Участники"
              title="Участники"
              className="bg-white p-[clamp(0.5rem,1vh,0.75rem)] rounded-[15px] shadow-sm hover:shadow-md transition-shadow text-black hover:text-main-desaturated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-main"
            >
              <Users className="h-[clamp(1.5rem,3vh,2.375rem)] w-[clamp(1.5rem,3vh,2.375rem)]" />
            </button>

            <Link
              href={homeHref}
              aria-label="На главную"
              title="На главную"
              className="bg-white p-[clamp(0.5rem,1vh,0.75rem)] rounded-[15px] shadow-sm hover:shadow-md transition-shadow text-black hover:text-main-desaturated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-main"
            >
              <Home className="h-[clamp(1.5rem,3vh,2.375rem)] w-[clamp(1.5rem,3vh,2.375rem)]" />
            </Link>
          </>
        )}
      </div>
    </div>
  )
}