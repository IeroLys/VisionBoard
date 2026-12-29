import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Project } from "@/db/schema";
import type { projectInvitations } from "@/db/schema";

// ============================================================================
// 1. МОКИ ЗАВИСИМОСТЕЙ
// ============================================================================

vi.mock("@/db", () => ({
  db: {
    query: {
      project: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
      },
      projectInvitations: {
        findFirst: vi.fn(),
      },
    },
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("@/lib/server/project-access", () => ({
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
  UNAUTHORIZED: "Unauthorized",
  NOT_FOUND: "Not found",
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("node:crypto", () => ({
  createHash: vi.fn(() => ({
    update: vi.fn(() => ({
      digest: vi.fn(() => "mock-hash"),
    })),
  })),
  randomBytes: vi.fn(() => ({
    toString: vi.fn(() => "mock-token-base64url"),
  })),
}));

// ============================================================================
// 2. ИМПОРТ ТЕСТИРУЕМЫХ ФУНКЦИЙ
// ============================================================================

import { db } from "@/db";
import { getProjectRole } from "@/lib/server/project-access";
import { getUserId } from "@/lib/actions/result";
import { revalidatePath } from "next/cache";
import {
  createProject,
  renameProject,
  updateProjectDescription,
  deleteProject,
  generateInviteToken,
  getProjectByToken,
  joinProjectByToken,
  leaveProject,
  removeProjectMember,
} from "../projects";

// ============================================================================
// 3. ВСПОМОГАТЕЛЬНЫЕ МОК-ОБЪЕКТЫ
// ============================================================================

const mockProject: Project = {
  id: "proj-1",
  title: "Test Project",
  description: "Test description",
  userId: "user-1",
  createdAt: new Date(),
  updatedAt: new Date(),
};

type ProjectInvitation = typeof projectInvitations.$inferSelect;

const mockInvitation: ProjectInvitation = {
  id: "inv-1",
  projectId: "proj-1",
  tokenHash: "mock-hash",
  role: "editor",
  createdAt: new Date(),
};

// ============================================================================
// 4. ТЕСТЫ
// ============================================================================

describe("Server Actions: projects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createProject", () => {
    it("возвращает UNAUTHORIZED, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await createProject("New Project");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Unauthorized");
      }
    });

    it("возвращает ошибку, если название пустое", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      const result = await createProject("   ");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Пожалуйста, введите название проекта");
      }
    });

    it("возвращает ошибку, если проект с таким названием уже существует", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.project.findFirst).mockResolvedValue(mockProject);
      const result = await createProject("Existing Project");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Проект с таким названием уже существует");
      }
    });

    it("успешно создаёт проект", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.project.findFirst).mockResolvedValue(undefined);
      vi.mocked(db.insert).mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([mockProject]),
        }),
      } as never);

      const result = await createProject("New Project");
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.title).toBe("Test Project");
      }
      expect(revalidatePath).toHaveBeenCalledWith("/");
    });
  });

  describe("renameProject", () => {
    it("возвращает UNAUTHORIZED, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await renameProject("proj-1", "New Name");
      expect(result.ok).toBe(false);
    });

    it("возвращает NOT_FOUND, если пользователь не owner/editor", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(getProjectRole).mockResolvedValue("viewer");
      const result = await renameProject("proj-1", "New Name");
      expect(result.ok).toBe(false);
    });

    it("возвращает NOT_FOUND, если проект не существует", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(getProjectRole).mockResolvedValue("owner");
      vi.mocked(db.query.project.findFirst).mockResolvedValue(undefined);
      const result = await renameProject("proj-1", "New Name");
      expect(result.ok).toBe(false);
    });

    it("успешно переименовывает проект", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(getProjectRole).mockResolvedValue("owner");
      vi.mocked(db.query.project.findFirst)
        .mockResolvedValueOnce({ userId: "user-1" } as never)
        .mockResolvedValueOnce(undefined);
      vi.mocked(db.update).mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ ...mockProject, title: "New Name" }]),
          }),
        }),
      } as never);

      const result = await renameProject("proj-1", "New Name");
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.title).toBe("New Name");
      }
    });
  });

  describe("updateProjectDescription", () => {
    it("возвращает UNAUTHORIZED, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await updateProjectDescription("proj-1", "New desc");
      expect(result.ok).toBe(false);
    });

    it("возвращает ошибку, если описание не строка", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      const result = await updateProjectDescription("proj-1", 123 as never);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Некорректное описание");
      }
    });

    it("возвращает ошибку, если описание слишком длинное", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      const longDesc = "a".repeat(2001);
      const result = await updateProjectDescription("proj-1", longDesc);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("2000 символов");
      }
    });

    it("возвращает NOT_FOUND, если пользователь не owner/editor", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(getProjectRole).mockResolvedValue("viewer");
      const result = await updateProjectDescription("proj-1", "New desc");
      expect(result.ok).toBe(false);
    });

    it("успешно обновляет описание", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(getProjectRole).mockResolvedValue("owner");
      vi.mocked(db.update).mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ id: "proj-1", description: "New desc" }]),
          }),
        }),
      } as never);

      const result = await updateProjectDescription("proj-1", "New desc");
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.description).toBe("New desc");
      }
    });

    it("обрезает пробелы в начале и конце описания", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(getProjectRole).mockResolvedValue("owner");
      vi.mocked(db.update).mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ id: "proj-1", description: "trimmed" }]),
          }),
        }),
      } as never);

      await updateProjectDescription("proj-1", "  trimmed  ");
      expect(db.update).toHaveBeenCalled();
    });
  });

  describe("deleteProject", () => {
    it("возвращает UNAUTHORIZED, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await deleteProject("proj-1");
      expect(result.ok).toBe(false);
    });

    it("возвращает NOT_FOUND, если пользователь не owner", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(getProjectRole).mockResolvedValue("editor");
      const result = await deleteProject("proj-1");
      expect(result.ok).toBe(false);
    });

    it("успешно удаляет проект", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(getProjectRole).mockResolvedValue("owner");
      vi.mocked(db.delete).mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([{ id: "proj-1" }]),
        }),
      } as never);

      const result = await deleteProject("proj-1");
      expect(result.ok).toBe(true);
      expect(revalidatePath).toHaveBeenCalledWith("/");
    });
  });

  describe("generateInviteToken", () => {
    it("возвращает UNAUTHORIZED, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await generateInviteToken("proj-1", "editor");
      expect(result.ok).toBe(false);
    });

    it("возвращает ошибку, если роль некорректная", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      const result = await generateInviteToken("proj-1", "owner" as never);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Выберите корректную роль");
      }
    });

    it("возвращает NOT_FOUND, если пользователь не owner проекта", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.project.findFirst).mockResolvedValue(undefined);
      const result = await generateInviteToken("proj-1", "editor");
      expect(result.ok).toBe(false);
    });

    it("успешно генерирует токен приглашения", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.project.findFirst).mockResolvedValue({ id: "proj-1" } as never);
      vi.mocked(db.insert).mockReturnValue({
        values: vi.fn(),
      } as never);

      const result = await generateInviteToken("proj-1", "editor");
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.token).toBe("mock-token-base64url");
        expect(result.data.role).toBe("editor");
      }
    });
  });

  describe("getProjectByToken", () => {
    it("возвращает null, если токен не строка", async () => {
      const result = await getProjectByToken(123 as never);
      expect(result).toBeNull();
    });

    it("возвращает null, если токен слишком короткий", async () => {
      const result = await getProjectByToken("short");
      expect(result).toBeNull();
    });

    it("возвращает null, если токен слишком длинный", async () => {
      const result = await getProjectByToken("a".repeat(101));
      expect(result).toBeNull();
    });

    it("возвращает null, если приглашение не найдено", async () => {
      vi.mocked(db.query.projectInvitations.findFirst).mockResolvedValue(undefined);
      const result = await getProjectByToken("valid-token-32-chars-long-enough");
      expect(result).toBeNull();
    });

    it("успешно возвращает проект по токену", async () => {
      vi.mocked(db.query.projectInvitations.findFirst).mockResolvedValue({
        projectId: "proj-1",
        role: "editor" as const,
      } as never);
      vi.mocked(db.query.project.findFirst).mockResolvedValue({
        ...mockProject,
        title: "Test Project",
        description: "Desc",
        userId: "user-1",
      });

      const result = await getProjectByToken("valid-token-32-chars-long-enough");
      expect(result).not.toBeNull();
      if (result) {
        expect(result.title).toBe("Test Project");
        expect(result.role).toBe("editor");
      }
    });
  });

  describe("joinProjectByToken", () => {
    it("возвращает UNAUTHORIZED, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await joinProjectByToken("valid-token");
      expect(result.ok).toBe(false);
    });

    it("возвращает ошибку, если ссылка недействительна", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.projectInvitations.findFirst).mockResolvedValue(undefined);
      const result = await joinProjectByToken("invalid-token");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Ссылка недействительна");
      }
    });

    it("успешно присоединяет к проекту", async () => {
  vi.mocked(getUserId).mockResolvedValue("user-2");
  vi.mocked(db.query.projectInvitations.findFirst).mockResolvedValue(mockInvitation);
  vi.mocked(db.query.project.findFirst).mockResolvedValue(mockProject);
  vi.mocked(db.insert).mockReturnValue({
    values: vi.fn().mockReturnValue({
      onConflictDoNothing: vi.fn(),
    }),
  } as never);

  const result = await joinProjectByToken("a".repeat(32)); // ← было "valid-token"
  expect(result.ok).toBe(true);
  expect(revalidatePath).toHaveBeenCalledWith("/");
});
  });

  describe("leaveProject", () => {
    it("возвращает UNAUTHORIZED, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await leaveProject("proj-1");
      expect(result.ok).toBe(false);
    });

    it("возвращает NOT_FOUND, если пользователь owner", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(getProjectRole).mockResolvedValue("owner");
      const result = await leaveProject("proj-1");
      expect(result.ok).toBe(false);
    });

    it("успешно покидает проект (editor)", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(getProjectRole).mockResolvedValue("editor");
      vi.mocked(db.delete).mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn(),
        }),
      } as never);

      const result = await leaveProject("proj-1");
      expect(result.ok).toBe(true);
      expect(revalidatePath).toHaveBeenCalledWith("/");
      expect(revalidatePath).toHaveBeenCalledWith("/project/proj-1");
    });

    it("успешно покидает проект (viewer)", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(getProjectRole).mockResolvedValue("viewer");
      vi.mocked(db.delete).mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn(),
        }),
      } as never);

      const result = await leaveProject("proj-1");
      expect(result.ok).toBe(true);
    });
  });

  describe("removeProjectMember", () => {
    it("возвращает UNAUTHORIZED, если пользователь не залогинен", async () => {
      vi.mocked(getUserId).mockResolvedValue(null);
      const result = await removeProjectMember("proj-1", "user-2");
      expect(result.ok).toBe(false);
    });

    it("возвращает NOT_FOUND, если пользователь не owner", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.project.findFirst).mockResolvedValue(undefined);
      const result = await removeProjectMember("proj-1", "user-2");
      expect(result.ok).toBe(false);
    });

    it("возвращает NOT_FOUND, если пытаешься удалить себя", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.project.findFirst).mockResolvedValue({ id: "proj-1" } as never);
      const result = await removeProjectMember("proj-1", "user-1");
      expect(result.ok).toBe(false);
    });

    it("успешно удаляет участника", async () => {
      vi.mocked(getUserId).mockResolvedValue("user-1");
      vi.mocked(db.query.project.findFirst).mockResolvedValue({ id: "proj-1" } as never);
      vi.mocked(db.delete).mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn(),
        }),
      } as never);

      const result = await removeProjectMember("proj-1", "user-2");
      expect(result.ok).toBe(true);
      expect(revalidatePath).toHaveBeenCalledWith("/");
      expect(revalidatePath).toHaveBeenCalledWith("/project/proj-1");
    });
  });
});