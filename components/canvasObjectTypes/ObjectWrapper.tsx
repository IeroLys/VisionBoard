import { memo } from "react";
import type { CanvasObject } from "./types";
import ImageObject from "./ImageObject";
import TextObject from "./TextObject";

export type ObjectActions = {
  start: (e: React.MouseEvent, id: string, mode: "move" | "resize" | "rotate") => void;
  remove: (id: string) => void;
  edit: (id: string, e?: React.MouseEvent) => void;
};

function Content({ obj }: { obj: CanvasObject }) {
  if (obj.type === "image") return <ImageObject obj={obj} />;
  if (obj.type === "text") return <TextObject obj={obj} />;
  if (obj.type === "comment") {
    return (
      <div className="w-60 whitespace-pre-wrap break-words rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-gray-800 shadow-md">
        {obj.text}
      </div>
    );
  }
  const fill = obj.color ?? "#6B78E5";
  return (
    <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" fill={fill}>
      {obj.type === "testCircle" ? <ellipse cx="50" cy="50" rx="50" ry="50" />
        : obj.type === "testTriangle" ? <polygon points="50,0 100,100 0,100" />
        : <rect width="100" height="100" />}
    </svg>
  );
}

const handle = "absolute flex h-6 w-6 items-center justify-center rounded-full bg-[#6B78E5] text-sm text-white";

function ObjectWrapper({ obj, isSelected, actions }: {
  obj: CanvasObject;
  isSelected: boolean;
  actions: ObjectActions;
}) {
  const isText = obj.type === "text";
  const isComment = obj.type === "comment";
  const begin = (mode: "move" | "resize" | "rotate") => (e: React.MouseEvent) => {
    if (e.button !== 0) return; // средняя кнопка двигает доску
    e.stopPropagation();
    actions.start(e, obj.id, mode);
  };

  return (
    <div
      data-canvas-object-id={obj.id}
      onMouseDown={begin("move")}
      onDoubleClick={isText || isComment ? (e) => actions.edit(obj.id, e) : undefined}
      style={{
        position: "absolute",
        left: obj.x,
        top: obj.y,
        width: isText ? "max-content" : isComment ? 240 : obj.width,
        height: isText || isComment ? "max-content" : obj.height,
        transform: `rotate(${obj.rotation ?? 0}deg)`,
        cursor: "grab",
        userSelect: "none",
      }}
    >
      <Content obj={obj} />
      {isSelected && (
        <>
          <div className="pointer-events-none absolute -inset-1 border-2 border-dashed border-[#6B78E5]" />
          <button aria-label="Удалить" className={`${handle} -right-4 -top-4`}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); actions.remove(obj.id); }}>✕</button>
          <button aria-label="Повернуть" className={`${handle} -left-4 -top-4 cursor-grab`}
            onMouseDown={begin("rotate")}>↻</button>
          {!isText && !isComment && (
            <button aria-label="Изменить размер" className={`${handle} -bottom-4 -right-4 cursor-nwse-resize`}
              onMouseDown={begin("resize")}>⤡</button>
          )}
        </>
      )}
    </div>
  );
}

export default memo(ObjectWrapper);
