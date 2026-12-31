import { describe, it, expect, vi, beforeEach } from "vitest";
import { parseTitle, getUserId, MAX_TITLE_LENGTH, UNAUTHORIZED, NOT_FOUND } from "../result";

vi.mock("@/lib/server/session", () => ({
  getServerSession: vi.fn(),
}));

import { getServerSession } from "@/lib/server/session";

describe("lib/actions/result", () => {
  describe("parseTitle", () => {
    it("принимает валидное название", () => {
      const result = parseTitle("  Мой проект  ", "Введите название");
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.title).toBe("Мой проект");
      }
    });

    it("принимает название ровно в MAX_TITLE_LENGTH символов", () => {
      const title = "a".repeat(MAX_TITLE_LENGTH);
      const result = parseTitle(title, "Введите название");
      expect(result.ok).toBe(true);
    });

    it("отклоняет название длиннее MAX_TITLE_LENGTH", () => {
      const title = "a".repeat(MAX_TITLE_LENGTH + 1);
      const result = parseTitle(title, "Введите название");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe(`Название не должно превышать ${MAX_TITLE_LENGTH} символов`);
      }
    });

    it("отклоняет пустую строку", () => {
      const result = parseTitle("", "Введите название");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Введите название");
      }
    });

    it("отклоняет строку из пробелов", () => {
      const result = parseTitle("   ", "Введите название");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Введите название");
      }
    });

    it("отклоняет null", () => {
      const result = parseTitle(null, "Введите название");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Введите название");
      }
    });

    it("отклоняет undefined", () => {
      const result = parseTitle(undefined, "Введите название");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Введите название");
      }
    });

    it("отклоняет число", () => {
      const result = parseTitle(42, "Введите название");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Введите название");
      }
    });

    it("отклоняет объект", () => {
      const result = parseTitle({}, "Введите название");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Введите название");
      }
    });

    it("отклоняет массив", () => {
      const result = parseTitle([], "Введите название");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Введите название");
      }
    });

    it("обрезает пробелы по краям, но сохраняет внутренние", () => {
      const result = parseTitle("  hello   world  ", "Введите название");
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.title).toBe("hello   world");
      }
    });

    it("использует переданное сообщение об ошибке для пустого значения", () => {
      const result = parseTitle("", "Пожалуйста, введите название проекта");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("Пожалуйста, введите название проекта");
      }
    });
  });

  describe("getUserId", () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it("возвращает id пользователя, если сессия есть", async () => {
      vi.mocked(getServerSession).mockResolvedValue({
        user: { id: "user-123" },
      } as never);

      const userId = await getUserId();
      expect(userId).toBe("user-123");
    });

    it("возвращает null, если сессии нет", async () => {
      vi.mocked(getServerSession).mockResolvedValue(null);

      const userId = await getUserId();
      expect(userId).toBeNull();
    });

    it("возвращает null, если в сессии нет пользователя", async () => {
      vi.mocked(getServerSession).mockResolvedValue({} as never);

      const userId = await getUserId();
      expect(userId).toBeNull();
    });
  });

  describe("Константы", () => {
    it("UNAUTHORIZED имеет корректное значение", () => {
      expect(UNAUTHORIZED).toBe("Необходимо войти в систему");
    });

    it("NOT_FOUND имеет корректное значение", () => {
      expect(NOT_FOUND).toBe("Не найдено");
    });

    it("MAX_TITLE_LENGTH равен 100", () => {
      expect(MAX_TITLE_LENGTH).toBe(100);
    });
  });
});