export type BaseObject = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type TestRectangleObject = BaseObject & {
  type: "testRectangle";
};

export type TestCircleObject = BaseObject & {
  type: "testCircle";
};

// Новый тип для текста
export type TextObjectType = {
  id: string;
  type: "text";
  x: number;
  y: number;
  text: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
};

// Объединяем все типы
export type CanvasObject = TestRectangleObject | TestCircleObject | TextObjectType;