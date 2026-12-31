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
    return <div className="p-10 text-center text-[clamp(1rem,1.5vw,1.25rem)]">Ссылка недействительна</div>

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
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-gray-50 px-[clamp(1rem,3vw,3rem)] py-[clamp(1rem,3vh,2.5rem)]">
      <div className="w-full max-w-[clamp(420px,42vw,560px)] rounded-[clamp(18px,2vw,25px)] border border-main/20 bg-overcast-sky px-[clamp(1.25rem,3vw,2.5rem)] pt-[clamp(1.5rem,3.5vh,2.75rem)] pb-[clamp(1.25rem,2.5vh,2rem)] text-center shadow-sm">
        <>
          <div className="mb-[clamp(1rem,2.2vh,1.5rem)]">
            <p className="mb-2 font-['Inter'] text-[clamp(1rem,1.4vw,1.35rem)] font-light text-black">
              Вас пригласили присоединиться к
            </p>
            <h1 className="mb-2 font-['Inter'] text-[clamp(1.4rem,2vw,1.9rem)] leading-tight font-medium text-main-desaturated">
              {project.title}
            </h1>
            <div className="mb-4 h-0.5 w-full bg-main/50" />
            <p className="font-['Inter'] text-[clamp(0.95rem,1.35vw,1.3rem)] font-light text-black">
              {roleLabel}
            </p>
            {project.description && (
              <p className="mt-3 rounded-[15px] bg-white/70 p-4 text-left text-[clamp(0.85rem,1.1vw,1.1rem)] whitespace-pre-wrap text-gray-700">
                {project.description}
              </p>
            )}
          </div>

          {isAuth ? (
            <InviteJoinButton token={token} />
          ) : (
            <>
              <h2 className="mt-6 mb-6 text-center font-['Inter'] text-[clamp(1.75rem,2.8vw,2.4rem)] font-normal text-main-desaturated">
                Вход
              </h2>
              <InviteAuthForm inviteToken={token} />
              <div className="mt-6 flex justify-center gap-1 font-['Inter'] text-[clamp(0.95rem,1.3vw,1.25rem)]">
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