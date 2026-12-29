import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Canvas, Task } from "@/db/schema";

// ============================================================================
// 1. МОКИ ЗАВИСИМОСТЕЙ
// ============================================================================

vi.mock("@/db", () => ({
  db: {
    query: {
      project: { findFirst: vi.fn() },
      canvas: { findFirst: vi.fn() },
    },
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("@/lib/server/project-access", () => ({
  canEditProject: vi.fn(),
  getProjectRole: vi.fn(),
}));

vi.mock("@/lib/actions/result", () => ({
  getUserId: vi.fn(),
  parseTitle: vi.fn((raw: string, errorMsg: string) => {
    const title = raw.trim();
    if (!title) return { ok: false, error: errorMsg };
    if (title.length > 100) return { ok: false, error: "Название слишком длинное" };
    return { ok: true, title };
  }),
  UNAUTHORIZED: "Необходимо войти в систему",
  NOT_FOUND: "Не найдено",
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

// ============================================================================
// 2. ИМПОРТ ТЕСТИРУЕМЫХ ФУНКЦИЙ
// ============================================================================

import { db } from "@/db";
import { canEditProject, getProjectRole } from "@/lib/server/project-access";
import { getUserId } from "@/lib/actions/result";
import { revalidatePath } from "next/cache";
import {
  getProjectWithCanvases,
  createCanvas,
  deleteCanvas,
  getCanvas,
  renameCanvas,
  saveCanvasData,
} from "../canvases";

// ============================================================================
// 3. ВСПОМОГАТЕЛЬНЫЕ МОК-ОБЪЕКТЫ
// ============================================================================

const mockCanvas: Canvas = {
  id: "canvas-1",
  title: "Test Canvas",
  projectId: "proj-1",
  data: { objects: [], lines: [] },
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockTask: Task = {
  id: "task-1",
  title: "Test Task",
  completed: false,
  canvasId: "canvas-1",
  createdAt: new Date(),
};

// ============================================================================
// 4. ТЕСТЫ
// ============================================================================

describe("Server Actions: canvases", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getProjectWithCanvases", () => {
    it("возвращает null, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await getProjectWithCanvases("proj-1");
      expect(result).toBeNull();
    });

    it("возвращает null, если пользователь не имеет доступа к проекту", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(getProjectRole).mockResolvedValue(null);
      const result = await getProjectWithCanvases("proj-1");
      expect(result).toBeNull();
    });

    it("возвращает null, если проект не найден", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(getProjectRole).mockResolvedValue("owner");
      vi.mocked(db.query.project.findFirst).mockResolvedValue(undefined);
      const result = await getProjectWithCanvases("proj-1");
      expect(result).toBeNull();
    });

    it("успешно возвращает проект с холстами", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(getProjectRole).mockResolvedValue("owner");
      vi.mocked(db.query.project.findFirst).mockResolvedValue({
        id: "proj-1",
        title: "Test Project",
        description: "Desc",
        userId: "user-1",
        createdAt: new Date(),
        updatedAt: new Date(),
        canvases: [mockCanvas],
        members: [],
      } as never);

      const result = await getProjectWithCanvases("proj-1");
      expect(result).not.toBeNull();
      if (result) {
        expect(result.title).toBe("Test Project");
        expect(result.currentRole).toBe("owner");
        expect(result.memberCount).toBe(1);
      }
    });
  });

  describe("createCanvas", () => {
    it("возвращает UNAUTHORIZED, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await createCanvas("proj-1", "New Canvas");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Необходимо войти в систему");
      }
    });

    it("возвращает NOT_FOUND, если пользователь не может редактировать проект", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(canEditProject).mockResolvedValue(false);
      const result = await createCanvas("proj-1", "New Canvas");
      expect(result.ok).toBe(false);
    });

    it("возвращает ошибку, если название пустое", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(canEditProject).mockResolvedValue(true);
      const result = await createCanvas("proj-1", "   ");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Пожалуйста, введите название холста");
      }
    });

    it("возвращает ошибку, если холст с таким названием уже существует", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(canEditProject).mockResolvedValue(true);
      vi.mocked(db.query.canvas.findFirst).mockResolvedValue(mockCanvas);
      const result = await createCanvas("proj-1", "Existing Canvas");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Холст с таким названием уже существует");
      }
    });

    it("успешно создаёт холст", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(canEditProject).mockResolvedValue(true);
      vi.mocked(db.query.canvas.findFirst).mockResolvedValue(undefined);
      vi.mocked(db.insert).mockReturnValue({
        values: vi.fn().mockReturnValue({
          onConflictDoNothing: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([mockCanvas]),
          }),
        }),
      } as never);

      const result = await createCanvas("proj-1", "New Canvas");
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.title).toBe("Test Canvas");
      }
      expect(revalidatePath).toHaveBeenCalledWith("/project/proj-1");
    });
  });

  describe("deleteCanvas", () => {
    it("возвращает UNAUTHORIZED, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await deleteCanvas("canvas-1");
      expect(result.ok).toBe(false);
    });

    it("возвращает NOT_FOUND, если холст не существует", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.canvas.findFirst).mockResolvedValue(undefined);
      const result = await deleteCanvas("canvas-1");
      expect(result.ok).toBe(false);
    });

    it("возвращает NOT_FOUND, если пользователь не может редактировать проект", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.canvas.findFirst).mockResolvedValue({ projectId: "proj-1" } as never);
      vi.mocked(canEditProject).mockResolvedValue(false);
      const result = await deleteCanvas("canvas-1");
      expect(result.ok).toBe(false);
    });

    it("успешно удаляет холст", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.canvas.findFirst).mockResolvedValue({ projectId: "proj-1" } as never);
      vi.mocked(canEditProject).mockResolvedValue(true);
      vi.mocked(db.delete).mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn(),
        }),
      } as never);

      const result = await deleteCanvas("canvas-1");
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.id).toBe("canvas-1");
      }
      expect(revalidatePath).toHaveBeenCalledWith("/project/proj-1");
    });
  });

  describe("getCanvas", () => {
    it("возвращает null, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await getCanvas("canvas-1");
      expect(result).toBeNull();
    });

    it("возвращает null, если холст не найден", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.canvas.findFirst).mockResolvedValue(undefined);
      const result = await getCanvas("canvas-1");
      expect(result).toBeNull();
    });

    it("возвращает null, если пользователь не имеет доступа к проекту", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.canvas.findFirst).mockResolvedValue({
        id: "canvas-1",
        project: { id: "proj-1", title: "Test", userId: "user-1" },
        tasks: [],
      } as never);
      vi.mocked(getProjectRole).mockResolvedValue(null);
      const result = await getCanvas("canvas-1");
      expect(result).toBeNull();
    });

    it("успешно возвращает холст", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.canvas.findFirst).mockResolvedValue({
        ...mockCanvas,
        project: { id: "proj-1", title: "Test", userId: "user-1" },
        tasks: [mockTask],
      } as never);
      vi.mocked(getProjectRole).mockResolvedValue("owner");

      const result = await getCanvas("canvas-1");
      expect(result).not.toBeNull();
      if (result) {
        expect(result.title).toBe("Test Canvas");
        expect(result.currentRole).toBe("owner");
      }
    });
  });

  describe("renameCanvas", () => {
    it("возвращает UNAUTHORIZED, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await renameCanvas("canvas-1", "New Name");
      expect(result.ok).toBe(false);
    });

    it("возвращает ошибку, если название пустое", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.canvas.findFirst).mockResolvedValue({ projectId: "proj-1" } as never);
      const result = await renameCanvas("canvas-1", "   ");
      expect(result.ok).toBe(false);
    });

    it("возвращает NOT_FOUND, если холст не существует", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.canvas.findFirst).mockResolvedValue(undefined);
      const result = await renameCanvas("canvas-1", "New Name");
      expect(result.ok).toBe(false);
    });

    it("успешно переименовывает холст", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.canvas.findFirst)
        .mockResolvedValueOnce({ projectId: "proj-1" } as never)
        .mockResolvedValueOnce(undefined);
      vi.mocked(canEditProject).mockResolvedValue(true);
      vi.mocked(db.update).mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ ...mockCanvas, title: "New Name" }]),
          }),
        }),
      } as never);

      const result = await renameCanvas("canvas-1", "New Name");
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.title).toBe("New Name");
      }
      expect(revalidatePath).toHaveBeenCalledWith("/project/proj-1");
      expect(revalidatePath).toHaveBeenCalledWith("/canvas/canvas-1");
    });
  });

  describe("saveCanvasData", () => {
    it("возвращает UNAUTHORIZED, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await saveCanvasData("canvas-1", { objects: [], lines: [] });
      expect(result.ok).toBe(false);
    });

    it("возвращает ошибку, если данные невалидны", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      const result = await saveCanvasData("canvas-1", { invalid: "data" });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Некорректные или слишком большие данные холста");
      }
    });

    it("возвращает NOT_FOUND, если холст не существует", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.canvas.findFirst).mockResolvedValue(undefined);
      const result = await saveCanvasData("canvas-1", { objects: [], lines: [] });
      expect(result.ok).toBe(false);
    });

    it("успешно сохраняет данные холста", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.canvas.findFirst).mockResolvedValue({ projectId: "proj-1" } as never);
      vi.mocked(canEditProject).mockResolvedValue(true);
      vi.mocked(db.update).mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn(),
          }),
        }),
      } as never);

      const result = await saveCanvasData("canvas-1", { objects: [], lines: [] });
      expect(result.ok).toBe(true);
    });
  });
});