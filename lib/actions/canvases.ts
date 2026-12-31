"use server";

import { and, asc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { canvas, project, task, type Canvas, type Task } from "@/db/schema";
import { canEditProject, getProjectRole } from "@/lib/server/project-access";
import {
  type ActionResult,
  getUserId,
  NOT_FOUND,
  parseTitle,
  UNAUTHORIZED,
} from "./result";
import { isCanvasData } from "@/lib/canvas-validation";

export type CanvasWithTasks = Canvas & { tasks: Task[] };

const DUPLICATE_CANVAS_TITLE = "Холст с таким названием уже существует";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCanvasTitleConflict(error: unknown) {
  return isRecord(error) && error.code === "23505" && error.constraint_name === "canvas_project_title_lower_idx";
}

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
    return { ok: false, error: DUPLICATE_CANVAS_TITLE };
  }

  const [created] = await db
    .insert(canvas)
    .values({ title: parsed.title, projectId })
    .onConflictDoNothing()
    .returning();
  if (!created) return { ok: false, error: DUPLICATE_CANVAS_TITLE };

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
    return { ok: false, error: DUPLICATE_CANVAS_TITLE };
  }

  let updated: Canvas | undefined;
  try {
    [updated] = await db
      .update(canvas)
      .set({ title: parsed.title })
      .where(eq(canvas.id, canvasId))
      .returning();
  } catch (error) {
    if (isCanvasTitleConflict(error)) return { ok: false, error: DUPLICATE_CANVAS_TITLE };
    throw error;
  }
  if (!updated) return { ok: false, error: NOT_FOUND };

  revalidatePath(`/project/${projectId}`);
  revalidatePath(`/canvas/${canvasId}`);
  return { ok: true, data: updated };
}

export async function saveCanvasData(
  canvasId: string,
  rawData: unknown
): Promise<ActionResult<void>> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: UNAUTHORIZED };

  if (!isCanvasData(rawData)) {
    return { ok: false, error: "Некорректные или слишком большие данные холста" };
  }

  const found = await db.query.canvas.findFirst({
    where: eq(canvas.id, canvasId),
    columns: { projectId: true },
  });
  
  if (!found) return { ok: false, error: NOT_FOUND };

  if (!(await canEditProject(found.projectId, userId))) return { ok: false, error: NOT_FOUND };

  await db
    .update(canvas)
    .set({ data: rawData })
    .where(eq(canvas.id, canvasId));
  return { ok: true, data: undefined };
}