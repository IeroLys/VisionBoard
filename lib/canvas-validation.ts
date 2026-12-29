import type { CanvasData } from "@/db/schema";

const MAX_CANVAS_BYTES = 8 * 1024 * 1024;
const MAX_CANVAS_OBJECTS = 2_000;
const MAX_CANVAS_LINES = 10_000;
const MAX_CANVAS_POINTS = 100_000;
const MAX_COORDINATE = 10_000_000;
const OBJECT_TYPES = new Set(["testRectangle", "testCircle", "testTriangle", "text", "comment", "image"]);
const HEX_COLOR = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown, min = -MAX_COORDINATE, max = MAX_COORDINATE): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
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