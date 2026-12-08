export type BaseObject = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  color?: string;
};

export type TestRectangleObject = BaseObject & {
  type: "testRectangle";
};

export type TestCircleObject = BaseObject & {
  type: "testCircle";
};

export type TestTriangleObject = BaseObject & {
  type: "testTriangle";
};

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
  rotation?: number;
  color?: string;
};

export type ImageObject = BaseObject & {
  type: "image";
  url: string;
};

export type CanvasObject = TestRectangleObject | TestCircleObject | TestTriangleObject | TextObjectType | ImageObject;