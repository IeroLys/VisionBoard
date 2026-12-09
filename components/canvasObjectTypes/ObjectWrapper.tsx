import { useState } from "react";
import type { CanvasObject } from "./types";
import TestCircleObject from "./TestCircleObject";
import TestRectangleObject from "./TestRectangleObject";
import ImageObject from "./ImageObject";
import TextObject from "./TextObject";

type Props = {
  obj: CanvasObject;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onDragStart: (e: React.MouseEvent) => void;
  onDragEnd: () => void;
  onResizeStart: (e: React.MouseEvent) => void;
  onEditText?: (e?: React.MouseEvent) => void;
};

function renderContent(
  obj: CanvasObject,
  onEditText?: (e?: React.MouseEvent) => void
) {
  switch (obj.type) {
    case "testCircle":
      return <TestCircleObject obj={obj} />;
    case "testRectangle":
      return <TestRectangleObject obj={obj} />;
    case "image":
      return <ImageObject obj={obj} />;
    case "text":
      return (
        <div
          onDoubleClick={onEditText}
          style={{ cursor: "pointer", userSelect: "none" }}
        >
          <TextObject obj={obj} />
        </div>
      );
    default: {
      const _: never = obj;
      return _;
    }
  }
}

export default function ObjectWrapper({
  obj,
  isSelected,
  onSelect,
  onDelete,
  onDragStart,
  onDragEnd,
  onResizeStart,
  onEditText,
}: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const isText = obj.type === "text";

  return (
    <div
      style={{
        position: "absolute",
        left: obj.x,
        top: obj.y,
        width: isText ? "max-content" : obj.width,
        height: isText ? "max-content" : obj.height,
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

          <button
            onMouseDown={(e) => {
              e.stopPropagation();
              onResizeStart(e);
            }}
            style={{
              position: "absolute",
              right: -15,
              bottom: -15,
              width: 24,
              height: 24,
              borderRadius: "50%",
              background: "#6B78E5",
              cursor: "nwse-resize",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 14,
              lineHeight: 1,
            }}
          >
            ⤡
          </button>
        </>
      )}
    </div>
  );
}