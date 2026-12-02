import Link from "next/link"
import { getProjectByToken } from "@/lib/actions/projects"
import InviteRegisterForm from "@/components/InviteRegisterForm"
import { notFound, redirect } from "next/navigation"
import { getServerSession } from "@/lib/server/session"

export default async function InviteRegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; title?: string }>
}) {
  const { token } = await searchParams

  if (!token) {
    return <div className="p-10 text-center">Ссылка недействительна</div>
  }

  const project = await getProjectByToken(token)
  if (!project) {
    notFound()
  }
  if (await getServerSession())
    redirect(`/invite?token=${encodeURIComponent(token)}`)

  const projectTitle = project.title

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-125 rounded-[25px] border border-main/20 bg-overcast-sky px-8 pt-10 pb-8 text-center shadow-sm">
        {/* Текст приглашения */}
        <div className="mb-6">
          <p className="mb-2 font-['Inter'] text-[20px] font-light text-black">
            Вас пригласили присоединиться к
          </p>
          <h1 className="mb-2 font-['Inter'] text-[28px] leading-tight font-medium text-main-desaturated">
            {projectTitle}
          </h1>
          <div className="mb-4 h-0.5 w-full bg-main/50" />
          <p className="font-['Inter'] text-[19px] font-light text-black">
            {project.role === "viewer"
              ? "Наблюдатель - только просмотр"
              : "Участник - просмотр и редактирование"}
          </p>
          {project.description && (
            <p className="mt-3 rounded-[15px] bg-white/70 p-4 text-left text-[16px] whitespace-pre-wrap text-gray-700">
              {project.description}
            </p>
          )}
        </div>

        <h2 className="mt-6 mb-6 text-center font-['Inter'] text-[34px] font-normal text-main-desaturated">
          Регистрация
        </h2>

        <InviteRegisterForm inviteToken={token} />

        <div className="mt-6 flex justify-center gap-1 font-['Inter'] text-[19px]">
          <span className="text-black">Уже есть аккаунт?</span>
          <Link
            href={`/invite?token=${token}`}
            className="text-main-desaturated hover:underline"
          >
            Войти
          </Link>
        </div>
      </div>
    </div>
  )
}
