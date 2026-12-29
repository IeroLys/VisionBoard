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

const MAX_CANVAS_BYTES = 8 * 1024 * 1024;
const MAX_CANVAS_OBJECTS = 2_000;
const MAX_CANVAS_LINES = 10_000;
const MAX_CANVAS_POINTS = 100_000;
const MAX_COORDINATE = 10_000_000;
const OBJECT_TYPES = new Set(["testRectangle", "testCircle", "testTriangle", "text", "comment", "image"]);
const HEX_COLOR = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;
const DUPLICATE_CANVAS_TITLE = "Холст с таким названием уже существует";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown, min = -MAX_COORDINATE, max = MAX_COORDINATE): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function isCanvasTitleConflict(error: unknown) {
  return isRecord(error) && error.code === "23505" && error.constraint_name === "canvas_project_title_lower_idx";
}

export function isCanvasData(value: unknown): value is CanvasData {
  if (!isRecord(value) || !Array.isArray(value.objects) || !Array.isArray(value.lines)) return false;
  if (value.objects.length > MAX_CANVAS_OBJECTS || value.lines.length > MAX_CANVAS_LINES) return false;

  const ids = new Set<string>();
  for (const object of value.objects) {
    if (!isRecord(object) || typeof object.id !== "string" || !object.id || object.id.length > 100) return false;
    if (ids.has(object.id) || !OBJECT_TYPES.has(String(object.type))) return false;
    ids.add(object.id);
    if (!isFiniteNumber(object.x) || !isFiniteNumber(object.y)) return false;

    if (object.type === "text") {
      if (
        typeof object.text !== "string" || object.text.length > 100_000 ||
        !isFiniteNumber(object.fontSize, 10, 150) ||
        typeof object.bold !== "boolean" || typeof object.italic !== "boolean" ||
        typeof object.underline !== "boolean"
      ) return false;
    } else if (object.type === "comment") {
      if (typeof object.text !== "string" || !object.text.trim() || object.text.length > 2_000) return false;
    } else {
      if (!isFiniteNumber(object.width, 1, MAX_COORDINATE) || !isFiniteNumber(object.height, 1, MAX_COORDINATE)) return false;
      if (object.type === "image") {
        const url = object.url;
        if (typeof url !== "string") return false;
        if (!/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/i.test(url)) return false;
        if (url.length > 5 * 1024 * 1024) return false;
      } else if (object.color !== undefined && (typeof object.color !== "string" || !HEX_COLOR.test(object.color))) {
        return false;
      }
    }

    if (object.rotation !== undefined && !isFiniteNumber(object.rotation, -360_000, 360_000)) return false;
  }

  let totalPoints = 0;
  for (const line of value.lines) {
    if (!isRecord(line) || !Array.isArray(line.points) || line.points.length < 2) return false;
    if (typeof line.color !== "string" || !HEX_COLOR.test(line.color) || !isFiniteNumber(line.size, 0.1, 100)) return false;
    totalPoints += line.points.length;
    if (totalPoints > MAX_CANVAS_POINTS) return false;
    for (const point of line.points) {
      if (!isRecord(point) || !isFiniteNumber(point.x) || !isFiniteNumber(point.y)) return false;
    }
  }

  try {
    const serialized = JSON.stringify(value);
    return typeof serialized === "string" && new TextEncoder().encode(serialized).byteLength <= MAX_CANVAS_BYTES;
  } catch {
    return false;
  }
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
