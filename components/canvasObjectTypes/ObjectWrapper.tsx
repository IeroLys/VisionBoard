import { useState } from "react";
import type { CanvasObject } from "./types";
import TestCircleObject from "./TestCircleObject";
import TestRectangleObject from "./TestRectangleObject";
import TextObject from "./TextObject";
import ImageObject from "./ImageObject";

type Props = {
  obj: CanvasObject;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onEditText?: (e?: React.MouseEvent) => void;
  onDragStart: (e: React.MouseEvent) => void;
  onDragEnd: () => void;
};

function normalizeValue(val: string | number | undefined): number {
  if (typeof val === "number") return val;
  if (typeof val === "string") {
    const num = parseFloat(val.replace("px", ""));
    return isNaN(num) ? 0 : num;
  }
  return 0;
}

function renderContent(
  obj: CanvasObject,
  onEditText?: (e?: React.MouseEvent) => void
) {
  switch (obj.type) {
    case "testCircle":
      return <TestCircleObject obj={obj} />;
    case "testRectangle":
      return <TestRectangleObject obj={obj} />;
    case "text":
      return (
        <div
          onDoubleClick={onEditText}
          style={{ cursor: "pointer", userSelect: "none" }}
        >
          <TextObject obj={obj} />
        </div>
      );
    case "image":
      return <ImageObject obj={obj} />;
    default:
      const _: never = obj;
      return _;
  }
}

export default function ObjectWrapper({
  obj,
  isSelected,
  onSelect,
  onDelete,
  onEditText,
  onDragStart,
  onDragEnd,
}: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const isText = obj.type === "text";

  // Нормализуем все числовые значения
  const x = normalizeValue(obj.x);
  const y = normalizeValue(obj.y);

  // Для text объектов width и height не существуют в типе, используем "max-content"
  const width = isText
    ? "max-content"
    : normalizeValue((obj as CanvasObject & { width?: number | string }).width);
  const height = isText
    ? "max-content"
    : normalizeValue((obj as CanvasObject & { height?: number | string }).height);

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: width,
        height: height,
        cursor: isDragging ? "grabbing" : "grab",
      }}
      onMouseDown={(e) => {
        e.stopPropagation();
        onSelect();
        onDragStart(e);
        setIsDragging(true);
      }}
      onMouseUp={() => {
        onDragEnd();
        setIsDragging(false);
      }}
    >
      {renderContent(obj, onEditText)}

      {isSelected && (
        <>
          <div
            style={{
              position: "absolute",
              inset: -4,
              border: "2px dashed #6B78E5",
              pointerEvents: "none",
            }}
          />
          <button
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            aria-label="Удалить"
            style={{
              position: "absolute",
              top: -15,
              right: -15,
              width: 24,
              height: 24,
              borderRadius: "50%",
              background: "#6B78E5",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 14,
              lineHeight: 1,
              color: "white",
            }}
          >
            ✕
          </button>
        </>
      )}
    </div>
  );
}