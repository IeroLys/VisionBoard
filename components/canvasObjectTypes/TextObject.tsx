// components/canvasObjectTypes/TextObject.tsx
"use client";

import type { TextObjectType } from "./types";

export default function TextObject({ obj }: { obj: TextObjectType }) {
  return (
    <div
      style={{
        fontSize: `${obj.fontSize}px`,
        fontWeight: obj.bold ? "bold" : "normal",
        fontStyle: obj.italic ? "italic" : "normal",
        textDecoration: obj.underline ? "underline" : "none",
        color: "#000",
        whiteSpace: "pre-wrap",
        userSelect: "none",
      }}
    >
      {obj.text}
    </div>
  );
}