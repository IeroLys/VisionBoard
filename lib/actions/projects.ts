"use server";

import { createHash, randomBytes } from "node:crypto";
import { and, asc, eq, sql, or, exists } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  project,
  projectInvitations,
  projectMembers,
  type Project,
  type ProjectMemberRole,
} from "@/db/schema";
import { getProjectRole } from "@/lib/server/project-access";
import {
  type ActionResult,
  getUserId,
  NOT_FOUND,
  parseTitle,
  UNAUTHORIZED,
} from "./result";

export type ProjectSummary = Project & {
  canvasCount: number;
  memberCount: number;
  role: "owner" | ProjectMemberRole;
};

export async function getProjects(): Promise<ProjectSummary[]> {
  const userId = await getUserId();
  if (!userId) return [];

  const rows = await db.query.project.findMany({
    where: or(
      eq(project.userId, userId),
      exists(
        db.select().from(projectMembers).where(
          and(
            eq(projectMembers.projectId, project.id),
            eq(projectMembers.userId, userId)
          )
        )
      )
    ),
    orderBy: [asc(project.createdAt)],
    with: {
      canvases: { columns: { id: true } },
      members: { columns: { userId: true, role: true } },
    },
  });

  return rows.map(({ canvases, members, ...p }) => ({
    ...p,
    canvasCount: canvases.length,
    memberCount: members.length + 1,
    role:
      p.userId === userId
        ? "owner" as const
        : members.find((member) => member.userId === userId)?.role ?? "viewer",
  }));
}

export async function createProject(
  rawTitle: string,
): Promise<ActionResult<Project>> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: UNAUTHORIZED };

  const parsed = parseTitle(rawTitle, "Пожалуйста, введите название проекта");
  if (!parsed.ok) return parsed;

  const duplicate = await db.query.project.findFirst({
    where: and(
      eq(project.userId, userId),
      sql`lower(${project.title}) = lower(${parsed.title})`,
    ),
  });
  if (duplicate) {
    return { ok: false, error: "Проект с таким названием уже существует" };
  }

  const [created] = await db
    .insert(project)
    .values({ title: parsed.title, userId })
    .returning();

  revalidatePath("/");
  return { ok: true, data: created };
}

export async function renameProject(
  projectId: string,
  rawTitle: string,
): Promise<ActionResult<Project>> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: UNAUTHORIZED };

  const parsed = parseTitle(rawTitle, "Пожалуйста, введите название проекта");
  if (!parsed.ok) return parsed;

  const role = await getProjectRole(projectId, userId);
  if (role !== "owner" && role !== "editor") return { ok: false, error: NOT_FOUND };
  const board = await db.query.project.findFirst({
    where: eq(project.id, projectId),
    columns: { userId: true },
  });
  if (!board) return { ok: false, error: NOT_FOUND };

  const duplicate = await db.query.project.findFirst({
    where: and(
      eq(project.userId, board.userId),
      sql`lower(${project.title}) = lower(${parsed.title})`,
      sql`${project.id} <> ${projectId}`,
    ),
  });
  if (duplicate) {
    return { ok: false, error: "Проект с таким названием уже существует" };
  }

  const [updated] = await db
    .update(project)
    .set({ title: parsed.title })
    .where(eq(project.id, projectId))
    .returning();
  if (!updated) return { ok: false, error: NOT_FOUND };

  revalidatePath("/");
  revalidatePath(`/project/${projectId}`);
  return { ok: true, data: updated };
}

const MAX_DESCRIPTION_LENGTH = 2000;

export async function updateProjectDescription(
  projectId: string,
  rawDescription: string,
): Promise<ActionResult<{ id: string; description: string }>> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: UNAUTHORIZED };

  if (typeof rawDescription !== "string") {
    return { ok: false, error: "Некорректное описание" };
  }
  const description = rawDescription.trim();
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    return {
      ok: false,
      error: `Описание не должно превышать ${MAX_DESCRIPTION_LENGTH} символов`,
    };
  }

  const role = await getProjectRole(projectId, userId);
  if (role !== "owner" && role !== "editor") return { ok: false, error: NOT_FOUND };

  const [updated] = await db
    .update(project)
    .set({ description })
    .where(eq(project.id, projectId))
    .returning({ id: project.id, description: project.description });
  if (!updated) return { ok: false, error: NOT_FOUND };

  revalidatePath(`/project/${projectId}`);
  return { ok: true, data: updated };
}

export async function deleteProject(
  projectId: string,
): Promise<ActionResult<{ id: string }>> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: UNAUTHORIZED };

  const role = await getProjectRole(projectId, userId);
  if (role !== "owner") return { ok: false, error: NOT_FOUND };

  const [deleted] = await db
    .delete(project)
    .where(eq(project.id, projectId))
    .returning({ id: project.id });
  if (!deleted) return { ok: false, error: NOT_FOUND };

  revalidatePath("/");
  return { ok: true, data: deleted };
}

function hashInviteToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function generateInviteToken(
  projectId: string,
  role: ProjectMemberRole,
): Promise<ActionResult<{ token: string; role: ProjectMemberRole }>> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: UNAUTHORIZED };
  if (role !== "editor" && role !== "viewer") {
    return { ok: false, error: "Выберите корректную роль" };
  }
  const board = await db.query.project.findFirst({
    where: and(eq(project.id, projectId), eq(project.userId, userId)),
    columns: { id: true },
  });
  if (!board) return { ok: false, error: NOT_FOUND };

  const token = randomBytes(32).toString("base64url");
  await db.insert(projectInvitations).values({
    projectId,
    tokenHash: hashInviteToken(token),
    role,
  });

  return { ok: true, data: { token, role } };
}

export async function getProjectByToken(token: string) {
  if (typeof token !== "string" || token.length < 32 || token.length > 100) return null;
  const invitation = await db.query.projectInvitations.findFirst({
    where: eq(projectInvitations.tokenHash, hashInviteToken(token)),
    columns: { projectId: true, role: true },
  });
  if (!invitation) return null;
  const found = await db.query.project.findFirst({
    where: eq(project.id, invitation.projectId),
    columns: { id: true, title: true, description: true, userId: true },
  });
  return found ? { ...found, role: invitation.role } : null;
}

export async function joinProjectByToken(token: string) {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: UNAUTHORIZED };

  const projectFound = await getProjectByToken(token);
  if (!projectFound) return { ok: false, error: "Ссылка недействительна" };

  if (projectFound.userId === userId) {
    return { ok: true, data: projectFound.id };
  }

  await db
    .insert(projectMembers)
    .values({
      projectId: projectFound.id,
      userId,
      role: projectFound.role,
    })
    .onConflictDoNothing();

  revalidatePath("/");
  return { ok: true, data: projectFound.id };
}

export async function isProjectMember(projectId: string, userId: string) {
  const role = await getProjectRole(projectId, userId);
  return role !== null;
}

export async function getProjectMembers(projectId: string) {
  const userId = await getUserId();
  if (!userId) return { ok: false as const, error: UNAUTHORIZED };

  const board = await db.query.project.findFirst({
    where: and(eq(project.id, projectId), eq(project.userId, userId)),
    with: {
      user: { columns: { id: true, name: true, email: true, image: true } },
      members: {
        with: {
          user: { columns: { id: true, name: true, email: true, image: true } },
        },
      },
    },
  });
  if (!board) return { ok: false as const, error: NOT_FOUND };

  const ownerId = board.user.id;

  const data = [
    { userId: ownerId, user: board.user, role: "owner" as const },
    ...board.members
      .filter(({ user }) => user.id !== ownerId)
      .map(({ user, role }) => ({ userId: user.id, user, role })),
  ];

  return { ok: true as const, data };
}

export async function removeProjectMember(projectId: string, memberUserId: string) {
  const userId = await getUserId();
  if (!userId) return { ok: false as const, error: UNAUTHORIZED };

  const board = await db.query.project.findFirst({
    where: and(eq(project.id, projectId), eq(project.userId, userId)),
    columns: { id: true },
  });
  if (!board || memberUserId === userId)
    return { ok: false as const, error: NOT_FOUND };

  await db
    .delete(projectMembers)
    .where(
      and(
        eq(projectMembers.projectId, projectId),
        eq(projectMembers.userId, memberUserId)
      )
    );
  revalidatePath("/");
  revalidatePath(`/project/${projectId}`);
  return { ok: true as const, data: memberUserId };
}

export async function leaveProject(projectId: string) {
  const userId = await getUserId();
  if (!userId) return { ok: false as const, error: UNAUTHORIZED };

  const role = await getProjectRole(projectId, userId);
  if (role !== "editor" && role !== "viewer") {
    return { ok: false as const, error: NOT_FOUND };
  }

  await db
    .delete(projectMembers)
    .where(
      and(
        eq(projectMembers.projectId, projectId),
        eq(projectMembers.userId, userId)
      )
    );
  revalidatePath("/");
  revalidatePath(`/project/${projectId}`);
  return { ok: true as const, data: projectId };
}