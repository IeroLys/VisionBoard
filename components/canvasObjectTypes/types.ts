export type BaseObject = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  rotation?: number;
};

export type ShapeType = "testRectangle" | "testCircle" | "testTriangle";
export type ShapeObjectType = BaseObject & { type: ShapeType };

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
};

export type CommentObjectType = {
  id: string;
  type: "comment";
  x: number;
  y: number;
  text: string;
  rotation?: number;
};

export type ImageObject = BaseObject & { type: "image"; url: string };

export type CanvasObject = ShapeObjectType | TextObjectType | CommentObjectType | ImageObject;
