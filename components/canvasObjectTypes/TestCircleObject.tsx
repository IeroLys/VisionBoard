
import type { ShapeObjectType } from "./types"; 

export default function TestCircleObject({ obj }: { obj: ShapeObjectType }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        borderRadius: "50%",
        background: obj.color || "blue",
        transform: obj.rotation !== undefined ? `rotate(${obj.rotation}deg)` : undefined,
        pointerEvents: "none",
        userSelect: "none",
      }}
    />
  );
}