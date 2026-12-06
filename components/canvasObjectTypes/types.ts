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

export type ImageObject = BaseObject & {
  type: "image";
  url: string;
};

// Объединяем все типы
export type CanvasObject = TestRectangleObject | TestCircleObject | TextObjectType | ImageObject;