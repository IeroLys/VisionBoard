import Link from "next/link"
import { getServerSession } from "@/lib/server/session"
import { getProjectByToken, isProjectMember } from "@/lib/actions/projects"
import InviteAuthForm from "@/components/InviteAuthForm"
import InviteJoinButton from "@/components/InviteJoinButton"
import { notFound, redirect } from "next/navigation"

export default async function InvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; title?: string }>
}) {
  const { token } = await searchParams

  if (!token)
    return <div className="p-10 text-center">Ссылка недействительна</div>

  const project = await getProjectByToken(token)
  if (!project) notFound()

  const session = await getServerSession()
  const isAuth = !!session

  let isMember = false
  if (isAuth && session?.user?.id) {
    isMember = await isProjectMember(project.id, session.user.id)
  }
  if (isMember) redirect(`/project/${project.id}`)

  const roleLabel =
    project.role === "viewer"
      ? "Наблюдатель - только просмотр"
      : "Участник - просмотр и редактирование"

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-125 rounded-[25px] border border-main/20 bg-overcast-sky px-8 pt-10 pb-8 text-center shadow-sm">
        <>
          <div className="mb-6">
            <p className="mb-2 font-['Inter'] text-[20px] font-light text-black">
              Вас пригласили присоединиться к
            </p>
            <h1 className="mb-2 font-['Inter'] text-[28px] leading-tight font-medium text-main-desaturated">
              {project.title}
            </h1>
            <div className="mb-4 h-0.5 w-full bg-main/50" />
            <p className="font-['Inter'] text-[19px] font-light text-black">
              {roleLabel}
            </p>
            {project.description && (
              <p className="mt-3 rounded-[15px] bg-white/70 p-4 text-left text-[16px] whitespace-pre-wrap text-gray-700">
                {project.description}
              </p>
            )}
          </div>

          {isAuth ? (
            <InviteJoinButton token={token} />
          ) : (
            <>
              <h2 className="mt-6 mb-6 text-center font-['Inter'] text-[34px] font-normal text-main-desaturated">
                Вход
              </h2>
              <InviteAuthForm inviteToken={token} />
              <div className="mt-6 flex justify-center gap-1 font-['Inter'] text-[19px]">
                <span className="text-black">Еще нет аккаунта?</span>
                <Link
                  href={`/invite/register?token=${token}`}
                  className="text-main-desaturated hover:underline"
                >
                  Зарегистрироваться
                </Link>
              </div>
            </>
          )}
        </>
      </div>
    </div>
  )
}
