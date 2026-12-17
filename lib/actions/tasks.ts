"use server"

import { eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/db"
import { canvas, project, task, type Task } from "@/db/schema"
import { canEditProject } from "@/lib/server/project-access"
import {
  type ActionResult,
  getUserId,
  NOT_FOUND,
  parseTitle,
  UNAUTHORIZED,
} from "./result"

/** Returns the canvas's projectId if the user may edit its project. */
async function editableCanvasProjectId(userId: string, canvasId: string) {
  const rows = await db
    .select({ projectId: canvas.projectId })
    .from(canvas)
    .innerJoin(project, eq(canvas.projectId, project.id))
    .where(eq(canvas.id, canvasId))
    .limit(1)
  const projectId = rows[0]?.projectId
  return projectId && (await canEditProject(projectId, userId))
    ? projectId
    : null
}

/** Returns the task with its projectId if the user may edit its project. */
async function editableTask(userId: string, taskId: string) {
  const rows = await db
    .select({ task, projectId: project.id })
    .from(task)
    .innerJoin(canvas, eq(task.canvasId, canvas.id))
    .innerJoin(project, eq(canvas.projectId, project.id))
    .where(eq(task.id, taskId))
    .limit(1)
  const found = rows[0]
  return found && (await canEditProject(found.projectId, userId)) ? found : null
}

export async function createTask(
  canvasId: string,
  rawTitle: string
): Promise<ActionResult<Task>> {
  const userId = await getUserId()
  if (!userId) return { ok: false, error: UNAUTHORIZED }

  const projectId = await editableCanvasProjectId(userId, canvasId)
  if (!projectId) return { ok: false, error: NOT_FOUND }

  const parsed = parseTitle(rawTitle, "Пожалуйста, введите название задачи")
  if (!parsed.ok) return parsed

  const [created] = await db
    .insert(task)
    .values({ title: parsed.title, canvasId })
    .returning()

  revalidatePath(`/project/${projectId}`)
  return { ok: true, data: created }
}

export async function setTaskCompleted(
  taskId: string,
  completed: boolean
): Promise<ActionResult<Task>> {
  const userId = await getUserId()
  if (!userId) return { ok: false, error: UNAUTHORIZED }

  const editable = await editableTask(userId, taskId)
  if (!editable) return { ok: false, error: NOT_FOUND }

  const [updated] = await db
    .update(task)
    .set({ completed })
    .where(eq(task.id, taskId))
    .returning()

  revalidatePath(`/project/${editable.projectId}`)
  return { ok: true, data: updated }
}

export async function deleteTask(
  taskId: string
): Promise<ActionResult<{ id: string }>> {
  const userId = await getUserId()
  if (!userId) return { ok: false, error: UNAUTHORIZED }

  const editable = await editableTask(userId, taskId)
  if (!editable) return { ok: false, error: NOT_FOUND }

  await db.delete(task).where(eq(task.id, taskId))

  revalidatePath(`/project/${editable.projectId}`)
  return { ok: true, data: { id: taskId } }
}

export async function updateTask(
  taskId: string,
  rawTitle: string
): Promise<ActionResult<Task>> {
  const userId = await getUserId()
  if (!userId) return { ok: false, error: UNAUTHORIZED }

  const editable = await editableTask(userId, taskId)
  if (!editable) return { ok: false, error: NOT_FOUND }

  const parsed = parseTitle(rawTitle, "Пожалуйста, введите название задачи")
  if (!parsed.ok) return parsed

  const [updated] = await db
    .update(task)
    .set({ title: parsed.title })
    .where(eq(task.id, taskId))
    .returning()

  revalidatePath(`/project/${editable.projectId}`)
  return { ok: true, data: updated }
}
