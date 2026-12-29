import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Task } from "@/db/schema";

// ============================================================================
// 1. МОКИ ЗАВИСИМОСТЕЙ
// ============================================================================

vi.mock("@/db", () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("@/lib/server/project-access", () => ({
  canEditProject: vi.fn(),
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
import { canEditProject } from "@/lib/server/project-access";
import { getUserId } from "@/lib/actions/result";
import { revalidatePath } from "next/cache";
import {
  createTask,
  setTaskCompleted,
  deleteTask,
  updateTask,
} from "../tasks";

// ============================================================================
// 3. ВСПОМОГАТЕЛЬНЫЕ МОК-ОБЪЕКТЫ
// ============================================================================

const mockTask: Task = {
  id: "task-1",
  title: "Test Task",
  completed: false,
  canvasId: "canvas-1",
  createdAt: new Date(),
};

const mockProjectId = "proj-1";

// ============================================================================
// 4. ТЕСТЫ
// ============================================================================

describe("Server Actions: tasks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createTask", () => {
    it("возвращает UNAUTHORIZED, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await createTask("canvas-1", "New Task");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Необходимо войти в систему");
      }
    });

    it("возвращает NOT_FOUND, если пользователь не может редактировать проект", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.select).mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue([]),
            }),
          }),
        }),
      } as never);

      const result = await createTask("canvas-1", "New Task");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Не найдено");
      }
    });

    it("возвращает ошибку, если название пустое", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.select).mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue([{ projectId: mockProjectId }]),
            }),
          }),
        }),
      } as never);
      vi.mocked(canEditProject).mockResolvedValue(true);

      const result = await createTask("canvas-1", "   ");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Пожалуйста, введите название задачи");
      }
    });

    it("успешно создаёт задачу", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.select).mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue([{ projectId: mockProjectId }]),
            }),
          }),
        }),
      } as never);
      vi.mocked(canEditProject).mockResolvedValue(true);
      vi.mocked(db.insert).mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([mockTask]),
        }),
      } as never);

      const result = await createTask("canvas-1", "New Task");
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.title).toBe("Test Task");
      }
      expect(revalidatePath).toHaveBeenCalledWith(`/project/${mockProjectId}`);
    });
  });

  describe("setTaskCompleted", () => {
    it("возвращает UNAUTHORIZED, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await setTaskCompleted("task-1", true);
      expect(result.ok).toBe(false);
    });

    it("возвращает NOT_FOUND, если пользователь не может редактировать проект", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.select).mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            innerJoin: vi.fn().mockReturnValue({
              where: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue([]),
              }),
            }),
          }),
        }),
      } as never);

      const result = await setTaskCompleted("task-1", true);
      expect(result.ok).toBe(false);
    });

    it("успешно отмечает задачу как выполненную", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.select).mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            innerJoin: vi.fn().mockReturnValue({
              where: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue([{ task: mockTask, projectId: mockProjectId }]),
              }),
            }),
          }),
        }),
      } as never);
      vi.mocked(canEditProject).mockResolvedValue(true);
      vi.mocked(db.update).mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ ...mockTask, completed: true }]),
          }),
        }),
      } as never);

      const result = await setTaskCompleted("task-1", true);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.completed).toBe(true);
      }
      expect(revalidatePath).toHaveBeenCalledWith(`/project/${mockProjectId}`);
    });

    it("успешно отмечает задачу как невыполненную", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.select).mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            innerJoin: vi.fn().mockReturnValue({
              where: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue([{ task: { ...mockTask, completed: true }, projectId: mockProjectId }]),
              }),
            }),
          }),
        }),
      } as never);
      vi.mocked(canEditProject).mockResolvedValue(true);
      vi.mocked(db.update).mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ ...mockTask, completed: false }]),
          }),
        }),
      } as never);

      const result = await setTaskCompleted("task-1", false);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.completed).toBe(false);
      }
    });
  });

  describe("deleteTask", () => {
    it("возвращает UNAUTHORIZED, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await deleteTask("task-1");
      expect(result.ok).toBe(false);
    });

    it("возвращает NOT_FOUND, если пользователь не может редактировать проект", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.select).mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            innerJoin: vi.fn().mockReturnValue({
              where: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue([]),
              }),
            }),
          }),
        }),
      } as never);

      const result = await deleteTask("task-1");
      expect(result.ok).toBe(false);
    });

    it("успешно удаляет задачу", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.select).mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            innerJoin: vi.fn().mockReturnValue({
              where: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue([{ task: mockTask, projectId: mockProjectId }]),
              }),
            }),
          }),
        }),
      } as never);
      vi.mocked(canEditProject).mockResolvedValue(true);
      vi.mocked(db.delete).mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn(),
        }),
      } as never);

      const result = await deleteTask("task-1");
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.id).toBe("task-1");
      }
      expect(revalidatePath).toHaveBeenCalledWith(`/project/${mockProjectId}`);
    });
  });

  describe("updateTask", () => {
    it("возвращает UNAUTHORIZED, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await updateTask("task-1", "New Title");
      expect(result.ok).toBe(false);
    });

    it("возвращает NOT_FOUND, если пользователь не может редактировать проект", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.select).mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            innerJoin: vi.fn().mockReturnValue({
              where: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue([]),
              }),
            }),
          }),
        }),
      } as never);

      const result = await updateTask("task-1", "New Title");
      expect(result.ok).toBe(false);
    });

    it("возвращает ошибку, если название пустое", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.select).mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            innerJoin: vi.fn().mockReturnValue({
              where: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue([{ task: mockTask, projectId: mockProjectId }]),
              }),
            }),
          }),
        }),
      } as never);
      vi.mocked(canEditProject).mockResolvedValue(true);

      const result = await updateTask("task-1", "   ");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Пожалуйста, введите название задачи");
      }
    });

    it("успешно обновляет название задачи", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.select).mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            innerJoin: vi.fn().mockReturnValue({
              where: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue([{ task: mockTask, projectId: mockProjectId }]),
              }),
            }),
          }),
        }),
      } as never);
      vi.mocked(canEditProject).mockResolvedValue(true);
      vi.mocked(db.update).mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ ...mockTask, title: "New Title" }]),
          }),
        }),
      } as never);

      const result = await updateTask("task-1", "New Title");
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.title).toBe("New Title");
      }
      expect(revalidatePath).toHaveBeenCalledWith(`/project/${mockProjectId}`);
    });
  });
});