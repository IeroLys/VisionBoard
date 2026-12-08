"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import DOMPurify from "dompurify";
import {
  ArrowLeft, MousePointer2, Pencil, Type, Image as ImageIcon,
  Square, Circle, MessageCircle, Check, X, ChevronsRight, ChevronsLeft,
  Minus, Plus, Bold, Italic, Underline, Eraser, Triangle
} from "lucide-react";
import TodoCard, { type TodoTask } from "@/components/todo-card";
import { renameCanvas, saveCanvasContent } from "@/lib/actions/canvases"; // <-- ИМПОРТ
import ObjectWrapper from "@/components/canvasObjectTypes/ObjectWrapper";
import type { CanvasObject } from "@/components/canvasObjectTypes/types";

declare global {
  interface Window {
    textTooltipTimer: ReturnType<typeof setTimeout>;
    brushTooltipTimer: ReturnType<typeof setTimeout>;
    shapeTooltipTimer: ReturnType<typeof setTimeout>;
  }
}

const SANITIZE_CONFIG: { ALLOWED_TAGS: string[]; ALLOWED_ATTR: string[] } = {
  ALLOWED_TAGS: ["span", "br", "b", "i", "u", "strong", "em", "div", "p"],
  ALLOWED_ATTR: ["style"],
};

const COLORS = [
  "#000000", "#8B4513", "#808080", "#FF0000", "#FFA500", "#FFD700",
  "#90EE90", "#008000", "#87CEEB", "#0000FF", "#8A2BE2", "#FFC0CB"
];

type Line = {
  points: { x: number; y: number }[];
  color: string;
  size: number;
};

const normalizeObject = (obj: unknown): CanvasObject => {
  const o = obj as Record<string, unknown>;
  return {
    ...o,
    x: Number(o.x) || 0,
    y: Number(o.y) || 0,
    width: Number(o.width) || 100,
    height: Number(o.height) || 100,
    fontSize: o.fontSize ? Number(o.fontSize) : 24,
    rotation: o.rotation ? Number(o.rotation) : 0,
  } as unknown as CanvasObject;
};

export default function CanvasEditor({
  canvasId,
  canvasTitle: initialTitle,
  initialTasks,
  projectId,
  readOnly = false,
  initialContent = { objects: [], lines: [] }, // <-- ПРИНИМАЕМ ПРОПС
}: {
  canvasId: string;
  canvasTitle: string;
  initialTasks: TodoTask[];
  projectId: string;
  readOnly?: boolean;
  initialContent?: { objects: any[]; lines: any[] };
}) {
  const [isTodoOpen, setIsTodoOpen] = useState(true);
  const [isDrawing, setIsDrawing] = useState(false);

  const [title, setTitle] = useState(initialTitle);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editTitleValue, setEditTitleValue] = useState(initialTitle);
  const [titleError, setTitleError] = useState("");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const getCtx = () => canvasRef.current?.getContext("2d") ?? null;

  // Инициализируем из пропсов
  const [objects, setObjects] = useState<CanvasObject[]>(() => 
    (initialContent.objects || []).map(normalizeObject)
  );
  const [lines, setLines] = useState<Line[]>(() => initialContent.lines || []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Сохранение с задержкой (debounce)
  useEffect(() => {
    if (!isMounted || readOnly) return;

    const timeoutId = setTimeout(async () => {
      await saveCanvasContent(canvasId, { objects, lines });
    }, 1000); // Сохраняем через 1 секунду после последнего изменения

    return () => clearTimeout(timeoutId);
  }, [objects, lines, canvasId, isMounted, readOnly]);

  const MIN_PERCENT = 20;
  const MAX_PERCENT = 500;
  const PERCENT_STEP = 10;
  const [percent, setPercent] = useState(100);
  const zoom = 100 / percent;

  const [pan, setPan] = useState({ x: -4500, y: -4500 });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const dragStart = useRef({ x: 0, y: 0, objX: 0, objY: 0 });

  const [rotatingId, setRotatingId] = useState<string | null>(null);
  const rotateStart = useRef({ centerX: 0, centerY: 0, startAngle: 0, objRotation: 0 });

  const [isZoomAnimating, setIsZoomAnimating] = useState(false);

  const applyZoom = (newPercent: number) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const newZoom = 100 / newPercent;
    const factor = newZoom / zoom;
    const newPanX = pan.x - (centerX - pan.x) * (factor - 1);
    const newPanY = pan.y - (centerY - pan.y) * (factor - 1);
    setPan({ x: newPanX, y: newPanY });
    setPercent(newPercent);
  };

  const animate = (fn: () => void) => {
    setIsZoomAnimating(true);
    fn();
    window.setTimeout(() => setIsZoomAnimating(false), 220);
  };

  const zoomIn = () => animate(() => applyZoom(Math.max(MIN_PERCENT, percent - PERCENT_STEP)));
  const zoomOut = () => animate(() => applyZoom(Math.min(MAX_PERCENT, percent + PERCENT_STEP)));

  type Tool = "hand" | "pen" | "text" | "eraser";
  const [activeTool, setActiveTool] = useState<Tool>("hand");

  const [brushColor, setBrushColor] = useState("#000000");
  const [brushSize, setBrushSize] = useState(3);
  const [showBrushTooltip, setShowBrushTooltip] = useState(false);
  
  const [showShapeTooltip, setShowShapeTooltip] = useState(false);
  const [shapeColor, setShapeColor] = useState("#6B78E5"); 

  const [textSettings, setTextSettings] = useState({
    fontSize: 24,
    bold: false,
    italic: false,
    underline: false,
  });

  const [fontSizeInput, setFontSizeInput] = useState("24");
  const [showTextTooltip, setShowTextTooltip] = useState(false);

  const [textInput, setTextInput] = useState<{
    visible: boolean;
    x: number;
    y: number;
    value: string;
    editingId?: string;
  }>({ visible: false, x: 0, y: 0, value: "" });

  const textareaRef = useRef<HTMLDivElement>(null);
  const htmlRef = useRef<string>("");
  const ignoreBlurRef = useRef(false);

  const currentLine = useRef<Line | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const parent = canvas.parentElement;
      if (parent) {
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
      }
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const redrawCanvas = useCallback(() => {
    const ctx = getCtx();
    const canvas = canvasRef.current;
    if (!ctx || !canvas) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-canvas.width / 2 + pan.x, -canvas.height / 2 + pan.y);

    lines.forEach((line) => {
      if (!line || !line.points || line.points.length < 1) return;

      ctx.beginPath();
      ctx.strokeStyle = line.color;
      ctx.lineWidth = line.size;
      ctx.moveTo(line.points[0].x, line.points[0].y);
      for (let i = 1; i < line.points.length; i++) {
        ctx.lineTo(line.points[i].x, line.points[i].y);
      }
      ctx.stroke();
    });

    if (currentLine.current && currentLine.current.points.length > 0) {
      ctx.beginPath();
      ctx.strokeStyle = currentLine.current.color;
      ctx.lineWidth = currentLine.current.size;
      ctx.moveTo(currentLine.current.points[0].x, currentLine.current.points[0].y);
      for (let i = 1; i < currentLine.current.points.length; i++) {
        ctx.lineTo(currentLine.current.points[i].x, currentLine.current.points[i].y);
      }
      ctx.stroke();
    }

    ctx.restore();
  }, [lines, pan, zoom]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  const handlePanStart = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((activeTool === "pen" || activeTool === "eraser") && e.button === 0) return;

    setSelectedId(null);
    const isLeftHand = e.button === 0 && activeTool === "hand";
    const isMiddle = e.button === 1;
    if (!isLeftHand && !isMiddle) return;
    e.preventDefault();
    setIsPanning(true);
    panStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handlePanMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isPanning) return;
    const dx = e.clientX - panStart.current.x;
    const dy = e.clientY - panStart.current.y;
    setPan({ x: panStart.current.panX + dx, y: panStart.current.panY + dy });
  };

  const handlePanEnd = () => setIsPanning(false);

  const handleDeleteObject = (id: string) => {
    setObjects((prev) => prev.filter((o) => o.id !== id));
    setSelectedId(null);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (readOnly) return;
    if (activeTool === "pen" || activeTool === "eraser") return;

    if (textInput.visible) {
      handleSaveText();
      return;
    }

    if (activeTool === "text") {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = (e.clientX - rect.left - pan.x) / zoom;
      const y = (e.clientY - rect.top - pan.y) / zoom;

      htmlRef.current = "";
      setTextInput({ visible: true, x, y, value: "" });
    }
  };

  const handleEditText = (obj: CanvasObject, e?: React.MouseEvent) => {
    if (readOnly) return;
    if (obj.type !== "text") return;

    htmlRef.current = obj.text;
    setTextInput({
      visible: true,
      x: obj.x,
      y: obj.y,
      value: obj.text,
      editingId: obj.id,
    });

    const newSettings = {
      fontSize: obj.fontSize || 24,
      bold: obj.bold || false,
      italic: obj.italic || false,
      underline: obj.underline || false,
    };
    setTextSettings(newSettings);
    setFontSizeInput(newSettings.fontSize.toString());

    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();

        if (e) {
          const range = document.caretRangeFromPoint(e.clientX, e.clientY);
          if (range) {
            const sel = window.getSelection();
            sel?.removeAllRanges();
            sel?.addRange(range);
          }
        } else {
          const range = document.createRange();
          const sel = window.getSelection();
          range.selectNodeContents(textareaRef.current);
          range.collapse(false);
          sel?.removeAllRanges();
          sel?.addRange(range);
        }
      }
    }, 0);
  };

  const handleObjectDragStart = (e: React.MouseEvent, id: string) => {
    if (readOnly) return;
    setSelectedId(id);
    setDraggingId(id);
    const obj = objects.find((o) => o.id === id);
    if (!obj) return;
    dragStart.current = {
      x: e.clientX,
      y: e.clientY,
      objX: obj.x,
      objY: obj.y,
    };
  };

  const handleObjectDragMove = (e: React.MouseEvent) => {
    if (readOnly || !draggingId) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    const worldDx = dx / zoom;
    const worldDy = dy / zoom;
    setObjects((prev) =>
      prev.map((obj) =>
        obj.id === draggingId
          ? { ...obj, x: dragStart.current.objX + worldDx, y: dragStart.current.objY + worldDy }
          : obj
      )
    );
  };

  const handleObjectDragEnd = () => {
    setDraggingId(null);
  };

  const handleRotateStart = (e: React.MouseEvent, id: string) => {
    if (readOnly) return;
    setRotatingId(id);
    
    const obj = objects.find((o) => o.id === id);
    if (!obj) return;

    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return;

    const objWidth = obj.type === "text" ? 100 : (obj as any).width || 100;
    const objHeight = obj.type === "text" ? 30 : (obj as any).height || 100;
    
    const worldCenterX = obj.x + objWidth / 2;
    const worldCenterY = obj.y + objHeight / 2;

    const screenCenterX = rect.left + worldCenterX * zoom + pan.x;
    const screenCenterY = rect.top + worldCenterY * zoom + pan.y;

    const startAngle = Math.atan2(e.clientY - screenCenterY, e.clientX - screenCenterX) * (180 / Math.PI);

    rotateStart.current = {
      centerX: screenCenterX,
      centerY: screenCenterY,
      startAngle,
      objRotation: obj.rotation || 0,
    };
  };

  const handleRotateMove = (e: React.MouseEvent) => {
    if (readOnly || !rotatingId) return;
    const { centerX, centerY, startAngle, objRotation } = rotateStart.current;

    const currentAngle = Math.atan2(e.clientY - centerY, e.clientX - centerX) * (180 / Math.PI);
    const deltaAngle = currentAngle - startAngle;
    const newRotation = objRotation + deltaAngle;

    setObjects((prev) =>
      prev.map((o) => (o.id === rotatingId ? { ...o, rotation: newRotation } : o))
    );
  };

  const handleRotateEnd = () => {
    setRotatingId(null);
  };

  const handleAddImage = (url: string, naturalWidth: number, naturalHeight: number) => {
    if (readOnly) return;
    const MAX_SIZE = 500;
    let width = naturalWidth;
    let height = naturalHeight;
    if (width > MAX_SIZE || height > MAX_SIZE) {
      const ratio = Math.min(MAX_SIZE / width, MAX_SIZE / height);
      width *= ratio;
      height *= ratio;
    }
    const viewport = viewportRef.current;
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const newObject: CanvasObject = {
      id: crypto.randomUUID(),
      type: "image",
      x: (centerX - pan.x) / zoom - width / 2,
      y: (centerY - pan.y) / zoom - height / 2,
      width,
      height,
      url,
    };
    setObjects((prev) => [...prev, newObject]);
  };

  const handleImageButtonClick = () => {
    if (readOnly) return;
    fileInputRef.current?.click();
  };

  const handleFileChange = (e1: React.ChangeEvent<HTMLInputElement>) => {
    const file = e1.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e2) => {
      const src = e2.target?.result as string;
      const img = new Image();
      img.onload = () => {
        handleAddImage(src, img.naturalWidth, img.naturalHeight);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
    e1.target.value = "";
  };

  const handleAddShape = (type: "circle" | "rectangle" | "triangle") => {
    if (readOnly) return;
    const viewport = viewportRef.current;
    if (!viewport) return;

    const rect = viewport.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    
    const width = 120;
    const height = 120;

    let objectType: CanvasObject["type"] = "testRectangle";
    if (type === "circle") objectType = "testCircle";
    if (type === "triangle") objectType = "testTriangle";

    const newObject: CanvasObject = {
      id: `shape-${Date.now()}`,
      type: objectType,
      x: (centerX - pan.x) / zoom - width / 2,
      y: (centerY - pan.y) / zoom - height / 2,
      width,
      height,
      color: shapeColor,
    } as CanvasObject;

    setObjects((prev) => [...prev, newObject]);
    setSelectedId(newObject.id);
    setShowShapeTooltip(false);
    setActiveTool("hand");
  };

  const handleUpdateSelectedShape = (updates: Partial<CanvasObject>) => {
    if (!selectedId) return;
    setObjects((prev) =>
      prev.map((o) => (o.id === selectedId ? ({ ...o, ...updates } as CanvasObject) : o))
    );
  };

  useEffect(() => {
    if (!textInput.visible || !textareaRef.current) return;

    textareaRef.current.innerHTML = htmlRef.current || textInput.value;

    if (!textInput.editingId) {
      const range = document.createRange();
      const sel = window.getSelection();
      range.selectNodeContents(textareaRef.current);
      range.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
  }, [textInput.visible, textInput.editingId, textInput.value]);

  const handleInput = (e: React.FormEvent<HTMLDivElement>) => {
    htmlRef.current = e.currentTarget.innerHTML;
  };

  const handleSaveText = () => {
    if (!textInput.visible) return;

    const rawHtml = textareaRef.current?.innerHTML || htmlRef.current;

    const normalizedHtml = rawHtml
      .replace(/<div[^>]*>/gi, "<br>")
      .replace(/<\/div>/gi, "")
      .replace(/<p[^>]*>/gi, "<br>")
      .replace(/<\/p>/gi, "");

    const htmlContent = DOMPurify.sanitize(normalizedHtml, SANITIZE_CONFIG);

    const strippedContent = htmlContent.replace(/<[^>]*>/g, "").trim();

    if (strippedContent) {
      if (textInput.editingId) {
        setObjects((prev) =>
          prev.map((o) =>
            o.id === textInput.editingId && o.type === "text"
              ? {
                  ...o,
                  text: htmlContent,
                  fontSize: textSettings.fontSize,
                  bold: textSettings.bold,
                  italic: textSettings.italic,
                  underline: textSettings.underline,
                }
              : o
          )
        );
      } else {
        const newObj: CanvasObject = {
          id: `text-${Date.now()}`,
          type: "text",
          x: textInput.x,
          y: textInput.y,
          text: htmlContent,
          fontSize: textSettings.fontSize,
          bold: textSettings.bold,
          italic: textSettings.italic,
          underline: textSettings.underline,
        };
        setObjects((prev) => [...prev, newObj]);
      }
    } else if (textInput.editingId) {
      setObjects((prev) => prev.filter((o) => o.id !== textInput.editingId));
    }

    htmlRef.current = "";
    setTextInput({ visible: false, x: 0, y: 0, value: "", editingId: undefined });
    setActiveTool("hand");
  };

  const handleSettingsChange = (
    key: "bold" | "italic" | "underline" | "fontSize",
    value: number | boolean
  ) => {
    setTextSettings((prev) => ({ ...prev, [key]: value }));

    if (key !== "fontSize") {
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          const range = document.createRange();
          const sel = window.getSelection();
          range.selectNodeContents(textareaRef.current);
          range.collapse(false);
          sel?.removeAllRanges();
          sel?.addRange(range);
        }
      }, 0);
    }
  };

  const applyFontSize = (val: string | number) => {
    const num = typeof val === "string" ? parseInt(val, 10) : val;
    if (!isNaN(num) && num >= 10 && num <= 150) {
      setTextSettings((prev) => ({ ...prev, fontSize: num }));
      setFontSizeInput(num.toString());
    } else {
      setFontSizeInput(textSettings.fontSize.toString());
    }

    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        const range = document.createRange();
        const sel = window.getSelection();
        range.selectNodeContents(textareaRef.current);
        range.collapse(false);
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    }, 0);
  };

  const handleSaveTitle = async () => {
    if (readOnly) return;
    if (!editTitleValue.trim()) { setTitleError("Название не может быть пустым"); return; }
    if (editTitleValue === title) { setIsEditingTitle(false); return; }
    const result = await renameCanvas(canvasId, editTitleValue);
    if (result.ok) { setTitle(editTitleValue); setIsEditingTitle(false); setTitleError(""); }
    else { setTitleError(result.error); }
  };

  const getCoords = (e: React.MouseEvent<HTMLElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    const rawX = e.clientX - rect.left;
    const rawY = e.clientY - rect.top;

    const x = (rawX - canvas.width / 2) / zoom + canvas.width / 2 - pan.x / zoom;
    const y = (rawY - canvas.height / 2) / zoom + canvas.height / 2 - pan.y / zoom;

    return { x, y };
  };

  const startDrawing = (e: React.MouseEvent<HTMLElement>) => {
    if (readOnly) return;
    if (activeTool === "eraser") {
      eraseAtPoint(e);
      return;
    }

    if (activeTool !== "pen") return;
    e.stopPropagation();
    setIsZoomAnimating(false);

    const ctx = getCtx();
    if (!ctx) return;

    const { x, y } = getCoords(e);
    currentLine.current = {
      points: [{ x, y }],
      color: brushColor,
      size: brushSize,
    };
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLElement>) => {
    if (readOnly) return;
    if (activeTool === "eraser") {
      if (isDrawing) eraseAtPoint(e);
      return;
    }

    if (activeTool !== "pen" || !isDrawing || !currentLine.current) return;
    e.stopPropagation();

    const { x, y } = getCoords(e);
    currentLine.current.points.push({ x, y });
    redrawCanvas();
  };

  const stopDrawing = () => {
    if (currentLine.current && currentLine.current.points.length > 1) {
      const lineToSave = { ...currentLine.current };
      setLines((prev) => [...prev, lineToSave]);
    }
    currentLine.current = null;
    setIsDrawing(false);
  };

  const isPointNearLine = (px: number, py: number, line: Line, threshold: number) => {
    const points = line.points;
    for (let i = 0; i < points.length - 1; i++) {
      const x1 = points[i].x;
      const y1 = points[i].y;
      const x2 = points[i + 1].x;
      const y2 = points[i + 1].y;

      const A = px - x1;
      const B = py - y1;
      const C = x2 - x1;
      const D = y2 - y1;

      const dot = A * C + B * D;
      const lenSq = C * C + D * D;
      let param = -1;
      if (lenSq !== 0) param = dot / lenSq;

      let xx, yy;

      if (param < 0) {
        xx = x1;
        yy = y1;
      } else if (param > 1) {
        xx = x2;
        yy = y2;
      } else {
        xx = x1 + param * C;
        yy = y1 + param * D;
      }

      const dx = px - xx;
      const dy = py - yy;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < threshold) {
        return true;
      }
    }
    return false;
  };

  const eraseAtPoint = (e: React.MouseEvent<HTMLElement>) => {
    const { x, y } = getCoords(e);

    setLines((prevLines) => {
      return prevLines.filter((line) => {
        if (!line || !line.points) return false;
        return !isPointNearLine(x, y, line, 15 / zoom);
      });
    });
  };

  const taskCounter = initialTasks.length;
  const completedCounter = initialTasks.filter((t) => t.completed).length;
  const completedPercent = taskCounter === 0 ? 0 : (completedCounter / taskCounter) * 100;

  return (
    <div className="flex h-screen w-full flex-col bg-gray-200 overflow-hidden relative">
      <div className="flex flex-1 relative overflow-hidden" ref={viewportRef}>

        <div
          ref={containerRef}
          className={`flex-1 relative overflow-hidden ${
            activeTool === "text" ? "cursor-text" : isPanning ? "cursor-grabbing" : activeTool === "pen" ? "cursor-crosshair" : activeTool === "eraser" ? "cursor-cell" : "cursor-default"
          }`}
          onMouseDown={(e) => {
            if (activeTool === "pen" || activeTool === "eraser") {
              if (activeTool === "eraser") setIsDrawing(true);
              startDrawing(e);
            } else {
              handlePanStart(e);
            }
          }}
          onMouseMove={(e) => {
            if (activeTool === "pen" || activeTool === "eraser") {
              draw(e);
            } else {
              handlePanMove(e);
              handleObjectDragMove(e);
              handleRotateMove(e);
            }
          }}
          onMouseUp={() => {
            if (activeTool === "pen" || activeTool === "eraser") {
              stopDrawing();
            } else {
              handlePanEnd();
              handleObjectDragEnd();
              handleRotateEnd();
            }
          }}
          onMouseLeave={() => {
            if (activeTool === "pen" || activeTool === "eraser") {
              stopDrawing();
            } else {
              handlePanEnd();
              handleObjectDragEnd();
              handleRotateEnd();
            }
          }}
          onClick={handleCanvasClick}
        >
          <div
            className="absolute origin-top-left bg-white"
            style={{
              width: 10000,
              height: 10000,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: "center",
              transition: isPanning ? "none" : isZoomAnimating ? "transform 200ms ease-out" : "none",
              backgroundImage: "radial-gradient(circle, #d4d4d8 2px, transparent 1px)",
              backgroundSize: "32px 32px",
            }}
          >
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />

            <div className="absolute inset-0" style={readOnly ? { pointerEvents: "none" } : undefined}>
              {objects.map((obj) => {
                if (textInput.visible && textInput.editingId === obj.id) return null;

                return (
                  <ObjectWrapper
                    key={obj.id}
                    obj={obj}
                    isSelected={selectedId === obj.id}
                    onSelect={() => { if (!readOnly) setSelectedId(obj.id); }}
                    onDelete={() => handleDeleteObject(obj.id)}
                    onEditText={(e) => handleEditText(obj, e)}
                    onDragStart={(e) => handleObjectDragStart(e, obj.id)}
                    onDragEnd={handleObjectDragEnd}
                    onRotateStart={(e) => handleRotateStart(e, obj.id)}
                  />
                );
              })}
            </div>

            {textInput.visible && (
              <div
                style={{ position: "absolute", left: textInput.x, top: textInput.y, zIndex: 50 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div
                  ref={textareaRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={handleInput}
                  onBlur={() => {
                    if (ignoreBlurRef.current) return;
                    handleSaveText();
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setTextInput({ visible: false, x: 0, y: 0, value: "", editingId: undefined });
                      setActiveTool("hand");
                    }
                  }}
                  style={{
                    fontSize: `${textSettings.fontSize}px`,
                    fontWeight: textSettings.bold ? "bold" : "normal",
                    fontStyle: textSettings.italic ? "italic" : "normal",
                    textDecoration: textSettings.underline ? "underline" : "none",
                    background: "transparent",
                    outline: "none",
                    padding: "4px",
                    color: "#000",
                    minWidth: "100px",
                    minHeight: "32px",
                    whiteSpace: "pre-wrap",
                    direction: "ltr",
                    textAlign: "left",
                    lineHeight: "1.2",
                    display: "inline-block",
                    wordBreak: "break-word",
                  }}
                />
              </div>
            )}
          </div>
        </div>

        {/* ПАНЕЛЬ TO DO */}
        <div className={`absolute right-0 top-0 bottom-0 w-[380px] bg-[#E6F0FF] border-l border-main/20 shadow-2xl transition-transform duration-300 ease-in-out z-20 flex flex-col ${isTodoOpen ? 'translate-x-0' : 'translate-x-full'}`}>
          <button
            onClick={() => setIsTodoOpen(!isTodoOpen)}
            className="absolute top-1/2 -left-10 -translate-y-1/2 opacity-40 hover:opacity-100 transition-opacity duration-200 z-30 text-black"
            title={isTodoOpen ? "Скрыть панель" : "Показать панель"}
          >
            {isTodoOpen ? <ChevronsRight size={36} /> : <ChevronsLeft size={36} />}
          </button>

          <div className="p-4 border-b border-main/10">
            {isEditingTitle && !readOnly ? (
              <div className="flex flex-col gap-2">
                <input
                  type="text"
                  value={editTitleValue}
                  onChange={(e) => { setEditTitleValue(e.target.value); setTitleError(""); }}
                  className="w-full bg-white rounded px-3 py-2 text-[16px] text-black outline-none focus:ring-2 focus:ring-main"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveTitle();
                    if (e.key === "Escape") setIsEditingTitle(false);
                  }}
                />
                <div className="flex justify-center gap-2">
                  <button onClick={handleSaveTitle} className="p-1 bg-white rounded hover:bg-gray-100 text-black"><Check size={18} /></button>
                  <button onClick={() => setIsEditingTitle(false)} className="p-1 bg-white rounded hover:bg-gray-100 text-black"><X size={18} /></button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => {
                  if (readOnly) return;
                  setEditTitleValue(title);
                  setIsEditingTitle(true);
                }}
                className={`bg-[#9FCEFF] rounded-[15px] px-4 py-2 text-center ${readOnly ? "" : "cursor-pointer hover:bg-[#7cb2eb] transition-colors"}`}
                title={readOnly ? "Только просмотр" : "Нажмите, чтобы изменить название"}
              >
                <h2 className="text-[18px] font-['Inter'] font-medium text-black truncate">{title}</h2>
              </div>
            )}
            {titleError && <p className="text-red-500 text-[12px] mt-1 text-center">{titleError}</p>}
          </div>

          <div className="flex-1 overflow-y-auto p-4 pb-0">
            <TodoCard canvasId={canvasId} initialTasks={initialTasks} hideToggle={true} isCanvasPage={true} hideProgress={true} readOnly={readOnly} />
          </div>

          <div className="p-4 border-t border-main/10 shrink-0">
            <div className="w-full bg-[#9FCEFF] rounded-full h-6 overflow-hidden">
              {completedCounter > 0 && (
                <div className="bg-main h-full rounded-full transition-all duration-300" style={{ width: `${completedPercent}%` }} />
              )}
            </div>
            <p className="mt-2 text-center text-[16px] text-black">{completedCounter} из {taskCounter}</p>
          </div>
        </div>
      </div>

      {/* НИЖНЯЯ ПАНЕЛЬ */}
      <div className={`absolute bottom-6 -translate-x-1/2 w-[600px] bg-[#6B78E5] rounded-[15px] px-8 py-2 flex items-center justify-evenly shadow-lg z-30 transition-all duration-300 ${isTodoOpen ? 'left-[calc(50%-190px)]' : 'left-1/2'}`}>
        <Link href={`/project/${projectId}`} className="p-2 bg-white/20 hover:bg-white/40 rounded-md transition-colors text-white" title="Назад к проекту">
          <ArrowLeft size={20} />
        </Link>

        {!readOnly && <>
          <div className="w-px h-6 bg-white/30"></div>

          <button
            onClick={() => setActiveTool("hand")}
            className={`p-2 rounded-md transition-colors ${activeTool === "hand" ? "bg-white text-[#6B78E5]" : "hover:bg-white/20 text-white"}`}
          >
            <MousePointer2 size={20} />
          </button>

          <div
            className="relative"
            onMouseEnter={() => {
              clearTimeout(window.brushTooltipTimer);
              setShowBrushTooltip(true);
            }}
            onMouseLeave={() => {
              window.brushTooltipTimer = setTimeout(() => setShowBrushTooltip(false), 200);
            }}
          >
            <button
              onClick={() => setActiveTool("pen")}
              className={`p-2 rounded-md transition-colors ${activeTool === "pen" ? "bg-white text-[#6B78E5]" : "hover:bg-white/20 text-white"}`}
              title="Кисточка"
            >
              <Pencil size={20} />
            </button>

            {showBrushTooltip && (
              <div
                className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-white rounded-[10px] shadow-xl border border-gray-200 p-3 flex flex-col gap-3 w-[180px] z-40"
                onMouseEnter={() => clearTimeout(window.brushTooltipTimer)}
                onMouseLeave={() => {
                  window.brushTooltipTimer = setTimeout(() => setShowBrushTooltip(false), 200);
                }}
              >
                <div>
                  <span className="text-[12px] text-gray-600 mb-1 block">Цвет:</span>
                  <div className="flex flex-wrap gap-1">
                    {COLORS.map((c) => (
                      <button
                        key={c}
                        onClick={() => setBrushColor(c)}
                        className={`w-5 h-5 rounded-full border ${brushColor === c ? 'border-main ring-2 ring-main/30' : 'border-gray-300'}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[12px] text-gray-600">Толщина:</span>
                    <span className="text-[12px] text-black font-medium">{brushSize}px</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="30"
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="w-full accent-[#6B78E5]"
                  />
                </div>
              </div>
            )}
          </div>

          <button
            onClick={() => setActiveTool("eraser")}
            className={`p-2 rounded-md transition-colors ${activeTool === "eraser" ? "bg-white text-[#6B78E5]" : "hover:bg-white/20 text-white"}`}
            title="Ластик"
          >
            <Eraser size={20} />
          </button>

          <div
            className="relative"
            onMouseEnter={() => {
              clearTimeout(window.textTooltipTimer);
              setShowTextTooltip(true);
            }}
            onMouseLeave={() => {
              window.textTooltipTimer = setTimeout(() => setShowTextTooltip(false), 200);
            }}
          >
            <button
              onClick={() => {
                setActiveTool("text");
                if (selectedId) {
                  const obj = objects.find(o => o.id === selectedId);
                  if (obj && obj.type === "text") {
                    handleEditText(obj);
                  }
                }
              }}
              className={`p-2 rounded-md transition-colors ${activeTool === "text" ? "bg-white text-[#6B78E5]" : "hover:bg-white/20 text-white"}`}
              title="Добавить текст"
            >
              <Type size={20} />
            </button>

            {showTextTooltip && (
              <div
                className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-white rounded-[10px] shadow-xl border border-gray-200 p-3 flex flex-col gap-2 w-[180px] z-40"
                onMouseEnter={() => {
                  clearTimeout(window.textTooltipTimer);
                  ignoreBlurRef.current = true;
                }}
                onMouseLeave={() => {
                  window.textTooltipTimer = setTimeout(() => {
                    setShowTextTooltip(false);
                    ignoreBlurRef.current = false;
                  }, 200);
                }}
                onMouseDown={(e) => e.preventDefault()}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[12px] text-gray-600">Размер:</span>
                  <div className="flex items-center border rounded overflow-hidden">
                    <button
                      onClick={() => applyFontSize(Math.max(10, textSettings.fontSize - 2))}
                      className="px-2 py-1 bg-gray-50 hover:bg-gray-200 text-black text-xs font-bold transition-colors"
                    >
                      -
                    </button>
                    <input
                      type="text"
                      value={fontSizeInput}
                      onChange={(e) => setFontSizeInput(e.target.value.replace(/\D/g, ''))}
                      onBlur={() => applyFontSize(fontSizeInput)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") applyFontSize(fontSizeInput);
                      }}
                      className="w-8 text-center text-black text-[13px] outline-none bg-transparent"
                    />
                    <button
                      onClick={() => applyFontSize(Math.min(150, textSettings.fontSize + 2))}
                      className="px-2 py-1 bg-gray-50 hover:bg-gray-200 text-black text-xs font-bold transition-colors"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="flex gap-2 justify-center mt-1">
                  <button
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSettingsChange("bold", !textSettings.bold)}
                    className={`p-1 rounded ${textSettings.bold ? 'bg-main text-white' : 'bg-gray-100 text-black'}`}
                  >
                    <Bold size={16} />
                  </button>
                  <button
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSettingsChange("italic", !textSettings.italic)}
                    className={`p-1 rounded ${textSettings.italic ? 'bg-main text-white' : 'bg-gray-100 text-black'}`}
                  >
                    <Italic size={16} />
                  </button>
                  <button
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSettingsChange("underline", !textSettings.underline)}
                    className={`p-1 rounded ${textSettings.underline ? 'bg-main text-white' : 'bg-gray-100 text-black'}`}
                  >
                    <Underline size={16} />
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            className="p-2 hover:bg-white/20 rounded-md transition-colors text-white"
            title="Вставить изображение"
            onClick={handleImageButtonClick}
          >
            <ImageIcon size={20} />
          </button>
          <input
            type="file"
            accept="image/*"
            ref={fileInputRef}
            onChange={handleFileChange}
            style={{ display: "none" }}
          />

          <div
            className="relative"
            onMouseEnter={() => {
              clearTimeout(window.shapeTooltipTimer);
              setShowShapeTooltip(true);
            }}
            onMouseLeave={() => {
              window.shapeTooltipTimer = setTimeout(() => setShowShapeTooltip(false), 200);
            }}
          >
            <button 
              className={`p-2 rounded-md transition-colors ${showShapeTooltip ? "bg-white text-[#6B78E5]" : "hover:bg-white/20 text-white"}`}
              title="Фигуры"
            >
              <Square size={20} />
            </button>

            {showShapeTooltip && (
              <div
                className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-white rounded-[10px] shadow-xl border border-gray-200 p-3 flex flex-col gap-3 w-[200px] z-40"
                onMouseEnter={() => clearTimeout(window.shapeTooltipTimer)}
                onMouseLeave={() => {
                  window.shapeTooltipTimer = setTimeout(() => setShowShapeTooltip(false), 200);
                }}
              >
                <div>
                  <span className="text-[12px] text-gray-600 mb-1 block">Цвет заливки:</span>
                  <div 
                    className="gap-1.5" 
                    style={{ 
                      display: "grid", 
                      gridTemplateColumns: "repeat(6, 1fr)", 
                      justifyItems: "center" 
                    }}
                  >
                    {COLORS.map((c) => {
                      const selectedObj = objects.find(o => o.id === selectedId);
                      const currentColor = selectedObj?.color || shapeColor;
                      
                      return (
                        <button
                          key={c}
                          onClick={() => {
                            setShapeColor(c);
                            if (selectedId) handleUpdateSelectedShape({ color: c });
                          }}
                          className={`w-5 h-5 rounded-full border ${currentColor === c ? 'border-main ring-2 ring-main/30' : 'border-gray-300'}`}
                          style={{ backgroundColor: c }}
                        />
                      );
                    })}
                  </div>
                </div>
                
                <div className="flex flex-row gap-3 justify-center border-t pt-2 border-gray-100">
                  <button 
                    onClick={() => {
                      if (selectedId) handleUpdateSelectedShape({ type: "testRectangle" } as any);
                      else handleAddShape("rectangle");
                    }}
                    className={`flex flex-col items-center gap-1 transition-colors ${objects.find(o => o.id === selectedId)?.type === "testRectangle" ? "text-main" : "text-gray-700 hover:text-main"}`}
                    title="Прямоугольник"
                  >
                    <Square size={24} />
                  </button>
                  <button 
                    onClick={() => {
                      if (selectedId) handleUpdateSelectedShape({ type: "testCircle" } as any);
                      else handleAddShape("circle");
                    }}
                    className={`flex flex-col items-center gap-1 transition-colors ${objects.find(o => o.id === selectedId)?.type === "testCircle" ? "text-main" : "text-gray-700 hover:text-main"}`}
                    title="Круг"
                  >
                    <Circle size={24} />
                  </button>
                  <button 
                    onClick={() => {
                      if (selectedId) handleUpdateSelectedShape({ type: "testTriangle" } as any);
                      else handleAddShape("triangle");
                    }}
                    className={`flex flex-col items-center gap-1 transition-colors ${objects.find(o => o.id === selectedId)?.type === "testTriangle" ? "text-main" : "text-gray-700 hover:text-main"}`}
                    title="Треугольник"
                  >
                    <Triangle size={24} />
                  </button>
                </div>
              </div>
            )}
          </div>

          <button className="p-2 hover:bg-white/20 rounded-md transition-colors text-white" title="Комментарии">
            <MessageCircle size={20} />
          </button>
        </>}

        <div className="w-px h-6 bg-white/30"></div>

        <div className="flex items-center gap-2 text-white">
          <button type="button" onClick={zoomOut} disabled={percent >= MAX_PERCENT} aria-label="Уменьшить" className="opacity-60 hover:opacity-100 disabled:opacity-20 transition-opacity"><Minus size={18} /></button>
          <span className="text-[14px] font-['Inter'] select-none">{Math.round(percent)}%</span>
          <button type="button" onClick={zoomIn} disabled={percent <= MIN_PERCENT} aria-label="Увеличить" className="opacity-60 hover:opacity-100 disabled:opacity-20 transition-opacity"><Plus size={18} /></button>
        </div>
      </div>
    </div>
  );
}