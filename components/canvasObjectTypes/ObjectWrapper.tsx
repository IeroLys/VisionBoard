import { useState } from "react";
import { RotateCw } from "lucide-react";
import type { CanvasObject } from "./types";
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
  onRotateStart?: (e: React.MouseEvent) => void;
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
    case "testRectangle":
      return (
        <div
          style={{
            width: "100%",
            height: "100%",
            backgroundColor: obj.color || "#6B78E5",
            borderRadius: "4px",
          }}
        />
      );

    case "testCircle":
      return (
        <div
          style={{
            width: "100%",
            height: "100%",
            backgroundColor: obj.color || "#6B78E5",
            borderRadius: "50%",
          }}
        />
      );

    case "testTriangle":
      return (
        <div
          style={{
            width: "100%",
            height: "100%",
            backgroundColor: obj.color || "#6B78E5",
            clipPath: "polygon(50% 0%, 100% 100%, 0% 100%)",
          }}
        />
      );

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
  onRotateStart,
}: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const isText = obj.type === "text";

  const x = normalizeValue(obj.x);
  const y = normalizeValue(obj.y);

  const width = isText
    ? "max-content"
    : normalizeValue((obj as CanvasObject & { width?: number | string }).width);
  const height = isText
    ? "max-content"
    : normalizeValue((obj as CanvasObject & { height?: number | string }).height);

  const buttonStyle: React.CSSProperties = {
    position: "absolute",
    width: 24,
    height: 24,
    borderRadius: "50%",
    background: "#6B78E5",
    color: "white",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: "2px solid white",
    boxShadow: "0 2px 4px rgba(0,0,0,0.15)",
    zIndex: 10,
    userSelect: "none",
    WebkitUserSelect: "none",
  };

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: width,
        height: height,
        cursor: isDragging ? "grabbing" : "grab",
        transform: `rotate(${obj.rotation || 0}deg)`,
        transformOrigin: "center center",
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
              ...buttonStyle,
              top: -30,
              right: -30,
            }}
          >
            ✕
          </button>

          <div
            onMouseDown={(e) => {
              e.stopPropagation();
              if (onRotateStart) onRotateStart(e);
            }}
            style={{
              ...buttonStyle,
              top: -30,
              left: -30,
              cursor: "grab",
            }}
            title="Вращать"
          >
            <RotateCw size={14} strokeWidth={2.5} />
          </div>
        </>
      )}
    </div>
  );
}