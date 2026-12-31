import { and, eq } from "drizzle-orm"
import { db } from "@/db"
import { project, projectMembers, type ProjectMemberRole } from "@/db/schema"

export type ProjectAccessRole = "owner" | ProjectMemberRole

export async function getProjectRole(
  projectId: string,
  userId: string
): Promise<ProjectAccessRole | null> {
  const board = await db.query.project.findFirst({
    where: eq(project.id, projectId),
    columns: { userId: true },
  })
  if (!board) return null
  if (board.userId === userId) return "owner"

  const membership = await db.query.projectMembers.findFirst({
    where: and(
      eq(projectMembers.projectId, projectId),
      eq(projectMembers.userId, userId)
    ),
    columns: { role: true },
  })
  return membership?.role ?? null
}

export async function canEditProject(projectId: string, userId: string) {
  const role = await getProjectRole(projectId, userId)
  return role === "owner" || role === "editor"
}
