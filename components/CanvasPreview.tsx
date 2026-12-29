"use client";

import type { CanvasData } from "@/db/schema";

type Props = {
  data: CanvasData | null | undefined;
  className?: string;
};

const MAX_OBJECTS = 120;
const MAX_LINES = 80;

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
}

function getBBox(data: CanvasData) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let hasContent = false;

  for (const obj of data.objects) {
    hasContent = true;
    minX = Math.min(minX, obj.x);
    minY = Math.min(minY, obj.y);

    if (obj.type === "text") {
      const fontSize = (obj.fontSize as number) ?? 24;
      const text = (obj.text as string) ?? "";
      const textLen = stripHtml(text).length || 10;
      const w = textLen * fontSize * 0.62;
      maxX = Math.max(maxX, obj.x + w);
      maxY = Math.max(maxY, obj.y + fontSize * 1.4);
    } else if (obj.type === "comment") {
      maxX = Math.max(maxX, obj.x + 24);
      maxY = Math.max(maxY, obj.y + 24);
    } else if (obj.width && obj.height) {
      maxX = Math.max(maxX, obj.x + obj.width);
      maxY = Math.max(maxY, obj.y + obj.height);
    } else {
      maxX = Math.max(maxX, obj.x + 50);
      maxY = Math.max(maxY, obj.y + 50);
    }
  }

  for (const line of data.lines) {
    if (!line.points.length) continue;
    hasContent = true;
    for (const p of line.points) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
  }

  if (!hasContent) return null;

  const pad = 16;
  const w = maxX - minX + pad * 2;
  const h = maxY - minY + pad * 2;
  return {
    x: minX - pad,
    y: minY - pad,
    w: Math.max(w, 100),
    h: Math.max(h, 100),
  };
}

function renderObject(obj: CanvasData["objects"][0]) {
  switch (obj.type) {
    case "testRectangle":
      return (
        <rect
          key={obj.id}
          x={obj.x}
          y={obj.y}
          width={obj.width ?? 100}
          height={obj.height ?? 100}
          fill={(obj.color as string) ?? "#6B78E5"}
          rx={4}
        />
      );
    case "testCircle": {
      const w = obj.width ?? 100;
      const h = obj.height ?? 100;
      return (
        <ellipse
          key={obj.id}
          cx={obj.x + w / 2}
          cy={obj.y + h / 2}
          rx={w / 2}
          ry={h / 2}
          fill={(obj.color as string) ?? "#6B78E5"}
        />
      );
    }
    case "testTriangle": {
      const w = obj.width ?? 100;
      const h = obj.height ?? 100;
      const pts = `${obj.x + w / 2},${obj.y} ${obj.x + w},${obj.y + h} ${obj.x},${obj.y + h}`;
      return <polygon key={obj.id} points={pts} fill={(obj.color as string) ?? "#6B78E5"} />;
    }
    case "image": {
      const url = obj.url as string;
      if (!url) return null;
      return (
        <image
          key={obj.id}
          href={url}
          x={obj.x}
          y={obj.y}
          width={obj.width ?? 100}
          height={obj.height ?? 100}
          preserveAspectRatio="xMidYMid meet"
        />
      );
    }
    case "text": {
      const fontSize = (obj.fontSize as number) ?? 24;
      const bold = obj.bold as boolean;
      const italic = obj.italic as boolean;
      const underline = obj.underline as boolean;
      const text = (obj.text as string) ?? "";
      return (
        <text
          key={obj.id}
          x={obj.x}
          y={obj.y + fontSize}
          fontSize={fontSize}
          fontWeight={bold ? "bold" : "normal"}
          fontStyle={italic ? "italic" : "normal"}
          textDecoration={underline ? "underline" : "none"}
          fill="#000"
          fontFamily="Inter, sans-serif"
        >
          {stripHtml(text).slice(0, 200)}
        </text>
      );
    }
    case "comment": {
      const text = (obj.text as string) ?? "";
      return (
        <g key={obj.id}>
          <rect x={obj.x} y={obj.y} width={24} height={24} rx={12} fill="#F59E0B" />
          <text x={obj.x + 12} y={obj.y + 17} fontSize={14} textAnchor="middle" fill="#fff">
            💬
          </text>
          {text && (
            <text x={obj.x + 30} y={obj.y + 17} fontSize={12} fill="#333">
              {stripHtml(text).slice(0, 40)}
            </text>
          )}
        </g>
      );
    }
    default:
      return null;
  }
}

export default function CanvasPreview({ data, className }: Props) {
  if (!data || (!data.objects.length && !data.lines.length)) {
    return <div className={className} />;
  }

  const bbox = getBBox(data);
  if (!bbox) return <div className={className} />;

  const objects = data.objects.slice(0, MAX_OBJECTS);
  const lines = data.lines.slice(0, MAX_LINES);

  return (
    <svg
      viewBox={`${bbox.x} ${bbox.y} ${bbox.w} ${bbox.h}`}
      className={className}
      preserveAspectRatio="xMidYMid meet"
    >
      {lines.map((line, i) => {
        const pts = line.points.map((p) => `${p.x},${p.y}`).join(" ");
        return (
          <polyline
            key={i}
            points={pts}
            stroke={line.color}
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      })}
      {objects.map((obj) => renderObject(obj))}
    </svg>
  );
}