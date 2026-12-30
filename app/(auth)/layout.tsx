import { redirect } from "next/navigation"
import { getServerSession } from "@/lib/server/session"

export default async function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const session = await getServerSession()
  if (session) redirect("/")

  return (
    <div className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-gray-50 px-[clamp(1rem,3vw,3rem)] py-[clamp(1rem,3vh,2.5rem)]">
      <div className="w-full max-w-[clamp(400px,42vw,620px)] rounded-[clamp(18px,2vw,25px)] border border-main bg-white p-[clamp(1.5rem,4vw,2.75rem)] shadow-sm">
        {children}
      </div>
    </div>
  )
}