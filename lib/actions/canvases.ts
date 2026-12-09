"use server";

import { and, asc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { canvas, project, task, type Canvas, type Task, type CanvasData } from "@/db/schema";
import { canEditProject, getProjectRole } from "@/lib/server/project-access";
import {
  type ActionResult,
  getUserId,
  NOT_FOUND,
  parseTitle,
  UNAUTHORIZED,
} from "./result";

export type CanvasWithTasks = Canvas & { tasks: Task[] };

export async function getProjectWithCanvases(projectId: string) {
  const userId = await getUserId();
  if (!userId) return null;

  const role = await getProjectRole(projectId, userId);
  if (!role) return null;

  const found = await db.query.project.findFirst({
    where: eq(project.id, projectId),
    with: {
      canvases: {
        orderBy: [asc(canvas.createdAt)],
        with: { tasks: { orderBy: [asc(task.createdAt)] } },
      },
      members: { columns: { userId: true, role: true } },
    },
  });
  if (!found) return null;
  const { members, ...board } = found;
  return { ...board, currentRole: role, memberCount: members.length + 1 };
}

export async function createCanvas(
  projectId: string,
  rawTitle: string,
): Promise<ActionResult<CanvasWithTasks>> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: UNAUTHORIZED };
  
  if (!(await canEditProject(projectId, userId))) return { ok: false, error: NOT_FOUND };

  const parsed = parseTitle(rawTitle, "Пожалуйста, введите название холста");
  if (!parsed.ok) return parsed;

  const duplicate = await db.query.canvas.findFirst({
    where: and(
      eq(canvas.projectId, projectId),
      sql`lower(${canvas.title}) = lower(${parsed.title})`,
    ),
  });
  if (duplicate) {
    return { ok: false, error: "Холст с таким названием уже существует" };
  }

  const [created] = await db
    .insert(canvas)
    .values({ title: parsed.title, projectId })
    .returning();

  revalidatePath(`/project/${projectId}`);
  return { ok: true, data: { ...created, tasks: [] } };
}

export async function deleteCanvas(
  canvasId: string,
): Promise<ActionResult<{ id: string }>> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: UNAUTHORIZED };

  const found = await db.query.canvas.findFirst({
    where: eq(canvas.id, canvasId),
    columns: { projectId: true },
  });
  if (!found) return { ok: false, error: NOT_FOUND };

  if (!(await canEditProject(found.projectId, userId))) return { ok: false, error: NOT_FOUND };

  await db.delete(canvas).where(eq(canvas.id, canvasId));

  revalidatePath(`/project/${found.projectId}`);
  return { ok: true, data: { id: canvasId } };
}

export async function getCanvas(canvasId: string) {
  const userId = await getUserId();
  if (!userId) return null;

  const found = await db.query.canvas.findFirst({
    where: eq(canvas.id, canvasId),
    with: {
      project: { columns: { id: true, title: true, userId: true } },
      tasks: { orderBy: [asc(task.createdAt)] },
    },
  });
  if (!found) return null;

  const role = await getProjectRole(found.project.id, userId);
  if (!role) return null;

  return { ...found, currentRole: role };
}

export async function renameCanvas(
  canvasId: string,
  rawTitle: string,
): Promise<ActionResult<Canvas>> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: UNAUTHORIZED };

  const parsed = parseTitle(rawTitle, "Пожалуйста, введите название холста");
  if (!parsed.ok) return parsed;

  const found = await db.query.canvas.findFirst({
    where: eq(canvas.id, canvasId),
    columns: { projectId: true },
  });
  if (!found) return { ok: false, error: NOT_FOUND };

  if (!(await canEditProject(found.projectId, userId))) return { ok: false, error: NOT_FOUND };

  const { projectId } = found;

  const duplicate = await db.query.canvas.findFirst({
    where: and(
      eq(canvas.projectId, projectId),
      sql`lower(${canvas.title}) = lower(${parsed.title})`,
      sql`${canvas.id} <> ${canvasId}`,
    ),
  });
  if (duplicate) {
    return { ok: false, error: "Холст с таким названием уже существует" };
  }

  const [updated] = await db
    .update(canvas)
    .set({ title: parsed.title })
    .where(eq(canvas.id, canvasId))
    .returning();

  revalidatePath(`/project/${projectId}`);
  revalidatePath(`/canvas/${canvasId}`);
  return { ok: true, data: updated };
}

export async function saveCanvasData(
  canvasId: string,
  data: CanvasData
): Promise<ActionResult<void>> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: UNAUTHORIZED };

  // Сначала проверяем, существует ли канва и получаем её projectId для проверки прав
  const found = await db.query.canvas.findFirst({
    where: eq(canvas.id, canvasId),
    columns: { projectId: true },
  });
  
  if (!found) return { ok: false, error: NOT_FOUND };

  // Проверяем, что пользователь имеет право редактировать этот проект
  if (!(await canEditProject(found.projectId, userId))) {
    return { ok: false, error: UNAUTHORIZED };
  }

  // Обновляем только колонку data
  await db
    .update(canvas)
    .set({ data })
    .where(eq(canvas.id, canvasId));
    return { ok: true, data: undefined };
}
