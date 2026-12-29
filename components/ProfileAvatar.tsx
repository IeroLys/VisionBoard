"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Trash2, User } from "lucide-react";
import { updateUserAvatar, removeUserAvatar } from "@/lib/actions/profile";

type Props = {
  initialImage: string | null;
  userName: string;
  size?: number;
  editable?: boolean;
  shape?: "circle" | "square";
  className?: string;
};

const MAX_SOURCE_BYTES = 10 * 1024 * 1024; // 10 МБ — исходный файл
const MAX_DIMENSION = 512; // px по большей стороне
const MAX_OUTPUT_BYTES = 1.5 * 1024 * 1024; // 1.5 МБ — после сжатия
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"];

async function fileToResizedDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Canvas 2D context unavailable");
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  let dataUrl = canvas.toDataURL("image/webp", 0.85);
  if (!dataUrl.startsWith("data:image/webp")) {
    dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  }
  return dataUrl;
}

export default function ProfileAvatar({
  initialImage,
  userName,
  size = 96,
  editable = true,
  shape = "circle",
  className = "",
}: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState<string | null>(initialImage);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setError(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Поддерживаются PNG, JPEG, WebP");
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      setError("Файл слишком большой (макс. 10 МБ)");
      return;
    }

    setLoading(true);
    try {
      const dataUrl = await fileToResizedDataUrl(file);

      if (dataUrl.length > MAX_OUTPUT_BYTES) {
        setError("Изображение слишком большое после сжатия");
        setLoading(false);
        return;
      }

      const res = await updateUserAvatar(dataUrl);
      if (!res.ok) {
        setError(res.error);
      } else {
        setImage(res.data.image);
        router.refresh();
      }
    } catch {
      setError("Не удалось обработать изображение");
    }
    setLoading(false);
  };

  const handleRemove = async () => {
    setLoading(true);
    setError(null);
    const res = await removeUserAvatar();
    if (!res.ok) {
      setError(res.error);
    } else {
      setImage(null);
      router.refresh();
    }
    setLoading(false);
  };

  const initials = userName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const shapeClass = shape === "square" ? "rounded-[20px]" : "rounded-full";

  return (
    <div className={`flex flex-col items-center gap-2 ${className}`}>
      <div
        className={`group relative flex items-center justify-center overflow-hidden border border-main bg-white ${shapeClass}`}
        style={{ width: size, height: size }}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={userName}
            className="h-full w-full object-cover"
          />
        ) : (
          <span
            className="font-['Inter'] font-medium text-main-desaturated"
            style={{ fontSize: size * 0.35 }}
          >
            {initials || <User size={size * 0.5} />}
          </span>
        )}

        {editable && (
          <>
            <div className="absolute inset-0 flex items-center justify-center gap-3 bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={loading}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-black shadow-sm transition-colors hover:bg-white disabled:cursor-not-allowed"
                aria-label="Загрузить фото"
                title="Загрузить фото"
              >
                <Camera size={28} />
              </button>

              {image && (
                <button
                  type="button"
                  onClick={handleRemove}
                  disabled={loading}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-red-500 shadow-sm transition-colors hover:bg-white disabled:cursor-not-allowed"
                  aria-label="Удалить фото"
                  title="Удалить фото"
                >
                  <Trash2 size={28} />
                </button>
              )}
            </div>

            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = "";
              }}
            />
          </>
        )}

        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 text-xs text-white">
            Загрузка...
          </div>
        )}
      </div>

      {error && (
        <span className="text-center text-xs text-red-500">{error}</span>
      )}
    </div>
  );
}