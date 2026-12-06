"use client";

import { useMemo } from "react";
import DOMPurify from "dompurify";
import type { TextObjectType } from "./types";

const SANITIZE_CONFIG = {
  ALLOWED_TAGS: ["span", "br", "b", "i", "u", "strong", "em", "div", "p"],
  ALLOWED_ATTR: ["style"],
};

export default function TextObject({ obj }: { obj: TextObjectType }) {
  // Вычисляем напрямую, без useEffect и setState
  const safeHtml = useMemo(
    () => DOMPurify.sanitize(obj.text || "", SANITIZE_CONFIG),
    [obj.text]
  );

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
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}