"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { user } from "@/db/schema";
import { type ActionResult, getUserId, UNAUTHORIZED } from "./result";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 МБ — с запасом для сжатого WebP
const ALLOWED_MIME = new Set(["image/png", "image/jpeg", "image/webp"]);

export async function updateUserAvatar(
  base64DataUrl: string
): Promise<ActionResult<{ image: string }>> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: UNAUTHORIZED };

  if (
    typeof base64DataUrl !== "string" ||
    !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(base64DataUrl)
  ) {
    return { ok: false, error: "Некорректный формат изображения" };
  }

  const mime = base64DataUrl.slice(5, base64DataUrl.indexOf(";")).toLowerCase();
  if (!ALLOWED_MIME.has(mime)) {
    return { ok: false, error: "Неподдерживаемый тип изображения" };
  }

  const base64 = base64DataUrl.split(",")[1] ?? "";
  const bytes = Buffer.from(base64, "base64").length;
  if (bytes > MAX_IMAGE_BYTES) {
    return { ok: false, error: "Файл слишком большой (макс. 2 МБ)" };
  }

  await db.update(user).set({ image: base64DataUrl }).where(eq(user.id, userId));

  revalidatePath("/");
  return { ok: true, data: { image: base64DataUrl } };
}

export async function removeUserAvatar(): Promise<ActionResult<{ image: null }>> {
  const userId = await getUserId();
  if (!userId) return { ok: false, error: UNAUTHORIZED };

  await db.update(user).set({ image: null }).where(eq(user.id, userId));

  revalidatePath("/");
  return { ok: true, data: { image: null } };
}
