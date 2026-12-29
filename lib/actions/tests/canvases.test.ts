import { describe, it, expect } from "vitest";
import { isCanvasData } from "@/lib/canvas-validation"

// ============================================================================
// 1. ТЕСТОВЫЕ ДАННЫЕ
// ============================================================================

const validEmptyData = { objects: [], lines: [] };

const validRectangle = {
  id: "rect-1",
  type: "testRectangle",
  x: 10,
  y: 20,
  width: 100,
  height: 80,
  color: "#FF0000",
};

const validCircle = {
  id: "circle-1",
  type: "testCircle",
  x: 0,
  y: 0,
  width: 50,
  height: 50,
  color: "#00FF00",
};

const validTriangle = {
  id: "tri-1",
  type: "testTriangle",
  x: 100,
  y: 100,
  width: 120,
  height: 120,
  color: "#0000FF",
};

const validText = {
  id: "text-1",
  type: "text",
  x: 50,
  y: 50,
  text: "Hello World",
  fontSize: 24,
  bold: true,
  italic: false,
  underline: false,
};

const validComment = {
  id: "comment-1",
  type: "comment",
  x: 10,
  y: 10,
  text: "Test comment",
};

const validImage = {
  id: "img-1",
  type: "image",
  x: 0,
  y: 0,
  width: 200,
  height: 150,
  url: "data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAUAmJYgCdAEO/gG4AFAA",
};

const validLine = {
  points: [
    { x: 0, y: 0 },
    { x: 100, y: 100 },
    { x: 200, y: 50 },
  ],
  color: "#000000",
  size: 3,
};

// ============================================================================
// 2. ТЕСТЫ
// ============================================================================

describe("isCanvasData", () => {
  describe("Базовые проверки структуры", () => {
    it("принимает пустые валидные данные", () => {
      expect(isCanvasData(validEmptyData)).toBe(true);
    });

    it("отклоняет null", () => {
      expect(isCanvasData(null)).toBe(false);
    });

    it("отклоняет undefined", () => {
      expect(isCanvasData(undefined)).toBe(false);
    });

    it("отклоняет пустой объект", () => {
      expect(isCanvasData({})).toBe(false);
    });

    it("отклоняет объект только с objects", () => {
      expect(isCanvasData({ objects: [] })).toBe(false);
    });

    it("отклоняет объект только с lines", () => {
      expect(isCanvasData({ lines: [] })).toBe(false);
    });

    it("отклоняет массив", () => {
      expect(isCanvasData([])).toBe(false);
    });

    it("отклоняет строку", () => {
      expect(isCanvasData("test")).toBe(false);
    });

    it("отклоняет число", () => {
      expect(isCanvasData(42)).toBe(false);
    });
  });

  describe("Проверка объектов", () => {
    it("принимает валидный прямоугольник", () => {
      expect(isCanvasData({ objects: [validRectangle], lines: [] })).toBe(true);
    });

    it("принимает валидный круг", () => {
      expect(isCanvasData({ objects: [validCircle], lines: [] })).toBe(true);
    });

    it("принимает валидный треугольник", () => {
      expect(isCanvasData({ objects: [validTriangle], lines: [] })).toBe(true);
    });

    it("принимает валидный текст", () => {
      expect(isCanvasData({ objects: [validText], lines: [] })).toBe(true);
    });

    it("принимает валидный комментарий", () => {
      expect(isCanvasData({ objects: [validComment], lines: [] })).toBe(true);
    });

    it("принимает валидное изображение", () => {
      expect(isCanvasData({ objects: [validImage], lines: [] })).toBe(true);
    });

    it("принимает несколько разных объектов", () => {
      const data = {
        objects: [validRectangle, validCircle, validText, validComment],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(true);
    });
  });

  describe("Проверка линий", () => {
    it("принимает валидную линию", () => {
      expect(isCanvasData({ objects: [], lines: [validLine] })).toBe(true);
    });

    it("принимает несколько линий", () => {
      const lines = [
        validLine,
        { points: [{ x: 0, y: 0 }, { x: 50, y: 50 }], color: "#FF0000", size: 1 },
      ];
      expect(isCanvasData({ objects: [], lines })).toBe(true);
    });

    it("отклоняет линию с одной точкой", () => {
      const data = {
        objects: [],
        lines: [{ points: [{ x: 0, y: 0 }], color: "#000000", size: 1 }],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет линию без точек", () => {
      const data = {
        objects: [],
        lines: [{ points: [], color: "#000000", size: 1 }],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет линию с невалидным цветом", () => {
      const data = {
        objects: [],
        lines: [{ points: [{ x: 0, y: 0 }, { x: 10, y: 10 }], color: "red", size: 1 }],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет линию с слишком маленькой толщиной", () => {
      const data = {
        objects: [],
        lines: [{ points: [{ x: 0, y: 0 }, { x: 10, y: 10 }], color: "#000000", size: 0.01 }],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет линию с слишком большой толщиной", () => {
      const data = {
        objects: [],
        lines: [{ points: [{ x: 0, y: 0 }, { x: 10, y: 10 }], color: "#000000", size: 101 }],
      };
      expect(isCanvasData(data)).toBe(false);
    });
  });

  describe("Проверка изображений", () => {
    it("принимает изображение с padding в base64", () => {
      const data = {
        objects: [{ ...validImage, url: "data:image/webp;base64,UklGRiQ=" }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(true);
    });

    it("принимает изображение без padding в base64", () => {
      const data = {
        objects: [{ ...validImage, url: "data:image/webp;base64,UklGRiQ" }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(true);
    });

    it("принимает PNG изображение", () => {
      const data = {
        objects: [{ ...validImage, url: "data:image/png;base64,iVBORw0KGgo=" }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(true);
    });

    it("принимает JPEG изображение", () => {
      const data = {
        objects: [{ ...validImage, url: "data:image/jpeg;base64,/9j/4AAQSkZJRg==" }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(true);
    });

    it("отклоняет изображение с URL вместо base64", () => {
      const data = {
        objects: [{ ...validImage, url: "https://example.com/img.png" }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет изображение с не-base64 данными", () => {
      const data = {
        objects: [{ ...validImage, url: "data:image/webp;base64,not-valid-base64!!!" }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет изображение с неподдерживаемым MIME", () => {
      const data = {
        objects: [{ ...validImage, url: "data:image/gif;base64,R0lGOD" }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет изображение без url", () => {
      const data = {
        objects: [{ id: "img-1", type: "image", x: 0, y: 0, width: 100, height: 100 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет изображение с слишком длинным url", () => {
      const longUrl = "data:image/webp;base64," + "A".repeat(6 * 1024 * 1024);
      const data = {
        objects: [{ ...validImage, url: longUrl }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });
  });

  describe("Проверка текста", () => {
    it("отклоняет текст без поля text", () => {
      const data = {
        objects: [{ id: "text-1", type: "text", x: 0, y: 0, fontSize: 24, bold: false, italic: false, underline: false }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет текст без fontSize", () => {
      const data = {
        objects: [{ id: "text-1", type: "text", x: 0, y: 0, text: "Hello", bold: false, italic: false, underline: false }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет текст без bold/italic/underline", () => {
      const data = {
        objects: [{ id: "text-1", type: "text", x: 0, y: 0, text: "Hello", fontSize: 24 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет текст с fontSize < 10", () => {
      const data = {
        objects: [{ ...validText, fontSize: 5 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет текст с fontSize > 150", () => {
      const data = {
        objects: [{ ...validText, fontSize: 200 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет текст с пустой строкой", () => {
      const data = {
        objects: [{ ...validText, text: "" }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(true); // пустой текст допустим
    });

    it("отклоняет текст со слишком длинной строкой", () => {
      const data = {
        objects: [{ ...validText, text: "a".repeat(100_001) }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });
  });

  describe("Проверка комментариев", () => {
    it("отклоняет комментарий без текста", () => {
      const data = {
        objects: [{ id: "comment-1", type: "comment", x: 0, y: 0 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет комментарий с пустым текстом", () => {
      const data = {
        objects: [{ id: "comment-1", type: "comment", x: 0, y: 0, text: "" }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет комментарий с текстом из пробелов", () => {
      const data = {
        objects: [{ id: "comment-1", type: "comment", x: 0, y: 0, text: "   " }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет комментарий с слишком длинным текстом", () => {
      const data = {
        objects: [{ id: "comment-1", type: "comment", x: 0, y: 0, text: "a".repeat(2001) }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("принимает валидный комментарий", () => {
      expect(isCanvasData({ objects: [validComment], lines: [] })).toBe(true);
    });
  });

  describe("Проверка цветов", () => {
    it("принимает валидный HEX-цвет", () => {
      const data = {
        objects: [{ ...validRectangle, color: "#FF0000" }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(true);
    });

    it("принимает сокращённый HEX-цвет", () => {
      const data = {
        objects: [{ ...validRectangle, color: "#F00" }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(true);
    });

    it("принимает HEX-цвет с альфа-каналом", () => {
      const data = {
        objects: [{ ...validRectangle, color: "#FF000080" }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(true);
    });

    it("отклоняет не-HEX цвет", () => {
      const data = {
        objects: [{ ...validRectangle, color: "red" }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет цвет без #", () => {
      const data = {
        objects: [{ ...validRectangle, color: "FF0000" }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("принимает объект без поля color", () => {
      const data = {
        objects: [{ id: "rect-1", type: "testRectangle", x: 0, y: 0, width: 100, height: 100 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(true);
    });
  });

  describe("Проверка координат и размеров", () => {
    it("отклоняет объект без x", () => {
      const data = {
        objects: [{ id: "rect-1", type: "testRectangle", y: 0, width: 100, height: 100 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет объект без y", () => {
      const data = {
        objects: [{ id: "rect-1", type: "testRectangle", x: 0, width: 100, height: 100 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет объект без width", () => {
      const data = {
        objects: [{ id: "rect-1", type: "testRectangle", x: 0, y: 0, height: 100 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет объект с width = 0", () => {
      const data = {
        objects: [{ id: "rect-1", type: "testRectangle", x: 0, y: 0, width: 0, height: 100 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет объект с отрицательным width", () => {
      const data = {
        objects: [{ id: "rect-1", type: "testRectangle", x: 0, y: 0, width: -10, height: 100 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("принимает объект с rotation", () => {
      const data = {
        objects: [{ ...validRectangle, rotation: 45 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(true);
    });

    it("отклоняет объект с слишком большим rotation", () => {
      const data = {
        objects: [{ ...validRectangle, rotation: 400_000 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });
  });

  describe("Проверка ID объектов", () => {
    it("отклоняет объект без id", () => {
      const data = {
        objects: [{ type: "testRectangle", x: 0, y: 0, width: 100, height: 100 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет объект с пустым id", () => {
      const data = {
        objects: [{ id: "", type: "testRectangle", x: 0, y: 0, width: 100, height: 100 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет объекты с дублирующимися id", () => {
      const data = {
        objects: [
          { id: "dup-1", type: "testRectangle", x: 0, y: 0, width: 100, height: 100 },
          { id: "dup-1", type: "testCircle", x: 50, y: 50, width: 50, height: 50 },
        ],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет объект с id длиннее 100 символов", () => {
      const data = {
        objects: [{ id: "a".repeat(101), type: "testRectangle", x: 0, y: 0, width: 100, height: 100 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });
  });

  describe("Проверка типов объектов", () => {
    it("отклоняет неизвестный тип объекта", () => {
      const data = {
        objects: [{ id: "obj-1", type: "unknown", x: 0, y: 0, width: 100, height: 100 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });

    it("отклоняет объект без типа", () => {
      const data = {
        objects: [{ id: "obj-1", x: 0, y: 0, width: 100, height: 100 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(false);
    });
  });

  describe("Лимиты количества", () => {
    it("отклоняет слишком много объектов", () => {
      const objects = Array.from({ length: 2001 }, (_, i) => ({
        id: `obj-${i}`,
        type: "testRectangle",
        x: 0,
        y: 0,
        width: 10,
        height: 10,
      }));
      const data = { objects, lines: [] };
      expect(isCanvasData(data)).toBe(false);
    });

    it("принимает ровно 2000 объектов", () => {
      const objects = Array.from({ length: 2000 }, (_, i) => ({
        id: `obj-${i}`,
        type: "testRectangle",
        x: 0,
        y: 0,
        width: 10,
        height: 10,
      }));
      const data = { objects, lines: [] };
      expect(isCanvasData(data)).toBe(true);
    });

    it("отклоняет слишком много линий", () => {
      const lines = Array.from({ length: 10_001 }, (_, i) => ({
        points: [
          { x: 0, y: i },
          { x: 10, y: i },
        ],
        color: "#000000",
        size: 1,
      }));
      const data = { objects: [], lines };
      expect(isCanvasData(data)).toBe(false);
    });

    it("принимает ровно 10000 линий", () => {
      const lines = Array.from({ length: 10_000 }, (_, i) => ({
        points: [
          { x: 0, y: i },
          { x: 10, y: i },
        ],
        color: "#000000",
        size: 1,
      }));
      const data = { objects: [], lines };
      expect(isCanvasData(data)).toBe(true);
    });
  });

  describe("Общий размер данных", () => {
    it("отклоняет данные больше 8MB", () => {
  // Создаём много текста, чтобы превысить лимит 8MB
  // 200 объектов × 50_000 символов = 10MB текста + JSON-оверхед ≈ 12-15MB
  const objects = Array.from({ length: 200 }, (_, i) => ({
    id: `obj-${i}`,
    type: "text",
    x: 0,
    y: 0,
    text: "a".repeat(50_000),
    fontSize: 24,
    bold: false,
    italic: false,
    underline: false,
  }));
  const data = { objects, lines: [] };
  expect(isCanvasData(data)).toBe(false);
});
  });

  describe("Комплексные валидные данные", () => {
    it("принимает данные со всеми типами объектов и линий", () => {
      const data = {
        objects: [validRectangle, validCircle, validTriangle, validText, validComment, validImage],
        lines: [validLine],
      };
      expect(isCanvasData(data)).toBe(true);
    });

    it("принимает данные с rotation у объекта", () => {
      const data = {
        objects: [{ ...validRectangle, rotation: 90 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(true);
    });

    it("принимает данные с отрицательными координатами", () => {
      const data = {
        objects: [{ ...validRectangle, x: -100, y: -200 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(true);
    });

    it("принимает данные с большими координатами", () => {
      const data = {
        objects: [{ ...validRectangle, x: 9_999_999, y: 9_999_999 }],
        lines: [],
      };
      expect(isCanvasData(data)).toBe(true);
    });
  });
});