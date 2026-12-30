"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import DOMPurify from "dompurify";
import { Square, Circle, Triangle } from "lucide-react";
import { saveCanvasData } from "@/lib/actions/canvases";
import ObjectWrapper, { type ObjectActions } from "@/components/canvasObjectTypes/ObjectWrapper";
import type { CanvasObject, ShapeType, TextObjectType } from "@/components/canvasObjectTypes/types";

export type Line = { points: { x: number; y: number }[]; color: string; size: number };
type Scene = { objects: CanvasObject[]; lines: Line[] };
type Tool = "hand" | "pen" | "text" | "eraser" | "comment";
type CommentDraft = { x: number; y: number; text: string; id?: string };
type Gesture =
  | { type: "pan"; sx: number; sy: number; x: number; y: number }
  | { type: "move" | "resize" | "rotate"; sx: number; sy: number; obj: CanvasObject; cx: number; cy: number }
  | { type: "draw"; line: Line }
  | { type: "erase" };

const COLORS = ["#000000", "#8B4513", "#808080", "#FF0000", "#FFA500", "#FFD700",
  "#90EE90", "#008000", "#87CEEB", "#0000FF", "#8A2BE2", "#FFC0CB"];
const clamp = (p: number) => Math.min(500, Math.max(20, p));

function nearLine(px: number, py: number, { points }: Line, limit: number) {
  return points.slice(1).some((b, i) => {
    const a = points[i], dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - a.x - t * dx, py - a.y - t * dy) < limit;
  });
}

function stroke(ctx: CanvasRenderingContext2D, line: Line, from = 0) {
  ctx.strokeStyle = line.color;
  ctx.lineWidth = line.size;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath();
  line.points.slice(from).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
}

export function useCanvas(canvasId: string, readOnly: boolean, initialObjects: CanvasObject[], initialLines: Line[]) {
  // ---------- сцена и история ----------
  const [h, setH] = useState(() => ({
    past: [] as Scene[],
    present: { objects: initialObjects, lines: initialLines } as Scene,
    future: [] as Scene[],
  }));
  const { objects, lines } = h.present;
  const sceneRef = useRef(h.present);
  const initialScene = useRef(h.present);
  const snapshot = useRef<Scene | null>(null);

  const live = useCallback((fn: (s: Scene) => Scene) => setH((p) => ({ ...p, present: fn(p.present) })), []);
  const commit = useCallback((fn: (s: Scene) => Scene) => setH((p) => {
    const next = fn(p.present);
    return next === p.present ? p : { past: [...p.past.slice(-49), p.present], present: next, future: [] };
  }), []);
  const handleUndo = useCallback(() => setH((p) => p.past.length
    ? { past: p.past.slice(0, -1), present: p.past[p.past.length - 1], future: [p.present, ...p.future] } : p), []);
  const handleRedo = useCallback(() => setH((p) => p.future.length
    ? { past: [...p.past, p.present], present: p.future[0], future: p.future.slice(1) } : p), []);

  // ---------- автосохранение ----------
  const pending = useRef<Scene | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const [saveError, setSaveError] = useState(false);
  const flush = useCallback(async () => {
    const data = pending.current;
    if (!data) return;
    pending.current = null;
    saveQueue.current = saveQueue.current
      .catch(() => undefined)
      .then(async () => {
        try {
          const res = await saveCanvasData(canvasId, data);
          if (!res.ok) {
            setSaveError(true);
            console.error("Ошибка сохранения:", res.error);
            return;
          }
          setSaveError(false);
        } catch (e) {
          setSaveError(true);
          console.error("Ошибка сохранения:", e);
        }
      });
    await saveQueue.current;
  }, [canvasId]);
  const retrySave = useCallback(() => {
    pending.current = sceneRef.current;
    void flush();
  }, [flush]);
  useEffect(() => {
    sceneRef.current = h.present;
    if (readOnly || h.present === initialScene.current) return;
    initialScene.current = null as unknown as Scene;
    pending.current = h.present;
    const t = setTimeout(flush, 1000);
    return () => clearTimeout(t);
  }, [h.present, readOnly, flush]);
  useEffect(() => () => { void flush(); }, [flush]); // досохранить при уходе со страницы

  // ---------- вид ----------
  const [view, setView] = useState({ x: 0, y: 0, z: 1 });
  const viewRef = useRef(view);
  useEffect(() => { viewRef.current = view; }, [view]);
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const toWorld = useCallback((cx: number, cy: number) => {
    const r = viewportRef.current!.getBoundingClientRect();
    const v = viewRef.current;
    return { x: (cx - r.left - v.x) / v.z, y: (cy - r.top - v.y) / v.z };
  }, []);

  const zoomAt = useCallback((delta: number, cx?: number, cy?: number) => {
    const r = viewportRef.current!.getBoundingClientRect();
    const px = cx === undefined ? r.width / 2 : cx - r.left;
    const py = cy === undefined ? r.height / 2 : cy - r.top;
    setView((v) => {
      const z = clamp(Math.round(v.z * 100) + delta) / 100;
      return { z, x: px - ((px - v.x) / v.z) * z, y: py - ((py - v.y) / v.z) * z };
    });
  }, []);

  // колесо / тачпад: прокрутка двигает доску, с Ctrl масштабирует
  useEffect(() => {
    const el = stageRef.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) zoomAt(e.deltaY > 0 ? -10 : 10, e.clientX, e.clientY);
      else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  // canvas всегда размером с экран, поэтому доска бесконечная и не грузит память
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(stageRef.current!);
    return () => ro.disconnect();
  }, []);

  const context = () => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return null;
    const d = window.devicePixelRatio || 1, v = viewRef.current;
    ctx.setTransform(d * v.z, 0, 0, d * v.z, d * v.x, d * v.y);
    return ctx;
  };

  const gesture = useRef<Gesture | null>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const c = canvasRef.current;
      if (!c) return;
      const d = window.devicePixelRatio || 1;
      const w = Math.round(size.w * d), hh = Math.round(size.h * d);
      if (c.width !== w || c.height !== hh) { c.width = w; c.height = hh; }
      const ctx = context();
      if (!ctx) return;
      ctx.clearRect(-view.x / view.z, -view.y / view.z, size.w / view.z, size.h / view.z);
      lines.forEach((l) => stroke(ctx, l));
      if (gesture.current?.type === "draw") stroke(ctx, gesture.current.line);
    });
    return () => cancelAnimationFrame(frame);
  }, [lines, view, size]);

  // ---------- инструменты ----------
  const [activeTool, setActiveTool] = useState<Tool>("hand");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState<CommentDraft | null>(null);
  const [brushColor, setBrushColor] = useState("#000000");
  const [brushSize, setBrushSize] = useState(3);
  const [isPanning, setIsPanning] = useState(false);

  // ---------- текст ----------
  const [textSettings, setTextSettings] = useState({ fontSize: 24, bold: false, italic: false, underline: false });
  const [fontSizeInput, setFontSizeInput] = useState("24");
  const [textInput, setTextInput] = useState<{ x: number; y: number; html: string; id?: string; caret?: { x: number; y: number } } | null>(null);
  const textRef = useRef(textInput);
  const textareaRef = useRef<HTMLDivElement>(null);
  const ignoreBlurRef = useRef(false);

  const focusText = (caret?: { x: number; y: number }) => setTimeout(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    let range = caret ? document.caretRangeFromPoint?.(caret.x, caret.y) : null;
    if (!range || !el.contains(range.startContainer)) {
      range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
    }
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, 0);

  const openText = (next: NonNullable<typeof textInput>) => { textRef.current = next; setTextInput(next); };
  const closeText = () => { textRef.current = null; setTextInput(null); setActiveTool("hand"); };

  useEffect(() => {
    if (!textInput || !textareaRef.current) return;
    textareaRef.current.innerHTML = DOMPurify.sanitize(textInput.html);
    focusText(textInput.caret);
  }, [textInput]);

  const handleEditText = (obj: CanvasObject, e?: React.MouseEvent) => {
    if (readOnly || obj.type !== "text") return;
    const { fontSize, bold, italic, underline } = obj;
    setTextSettings({ fontSize, bold, italic, underline });
    setFontSizeInput(String(fontSize));
    openText({ x: obj.x, y: obj.y, html: obj.text, id: obj.id, caret: e && { x: e.clientX, y: e.clientY } });
  };

  const handleSaveText = () => {
    const t = textRef.current;
    if (!t) return;
    const raw = (textareaRef.current?.innerHTML ?? "").replace(/<(div|p)[^>]*>/gi, "<br>").replace(/<\/(div|p)>/gi, "");
    const text = DOMPurify.sanitize(raw, { ALLOWED_TAGS: ["span", "br", "b", "i", "u", "strong", "em"], ALLOWED_ATTR: ["style"] });
    const empty = !text.replace(/<[^>]*>|&nbsp;/g, "").trim();
    const id = t.id ?? crypto.randomUUID();
    closeText();
    commit((s) => {
      if (empty) return t.id ? { ...s, objects: s.objects.filter((o) => o.id !== id) } : s;
      const obj: TextObjectType = { id, type: "text", x: t.x, y: t.y, text, ...textSettings };
      return { ...s, objects: t.id ? s.objects.map((o) => (o.id === id ? { ...o, ...obj } as TextObjectType : o)) : [...s.objects, obj] };
    });
  };

  const handleSettingsChange = (key: "bold" | "italic" | "underline", value: boolean) => {
    setTextSettings((p) => ({ ...p, [key]: value }));
    focusText();
  };
  const applyFontSize = (val: string | number) => {
    const n = Number(val);
    const fontSize = n >= 10 && n <= 150 ? n : textSettings.fontSize;
    setTextSettings((p) => ({ ...p, fontSize }));
    setFontSizeInput(String(fontSize));
    focusText();
  };

  const saveComment = () => {
    const draft = commentDraft;
    if (!draft || !draft.text.trim()) return;
    const text = draft.text.trim();
    const id = draft.id ?? crypto.randomUUID();
    commit((s) => ({
      ...s,
      objects: draft.id
        ? s.objects.map((obj) => obj.id === id && obj.type === "comment" ? { ...obj, x: draft.x, y: draft.y, text } : obj)
        : [...s.objects, { id, type: "comment" as const, x: draft.x, y: draft.y, text }],
    }));
    setSelectedId(id);
    setCommentDraft(null);
    setActiveTool("hand");
  };
  const cancelComment = useCallback(() => {
    setCommentDraft(null);
    setActiveTool("hand");
  }, []);

  // ---------- объекты ----------
  const editRef = useRef(handleEditText);
  useEffect(() => { editRef.current = handleEditText; });
  const [actions] = useState<ObjectActions>(() => ({
    start: (e, id, mode) => {
      const obj = sceneRef.current.objects.find((o) => o.id === id);
      if (!obj) return;
      const el = mode === "rotate" ? (e.currentTarget as HTMLElement).parentElement! : (e.currentTarget as HTMLElement);
      const r = el.getBoundingClientRect();
      setSelectedId(id);
      snapshot.current = sceneRef.current;
      gesture.current = { type: mode, sx: e.clientX, sy: e.clientY, obj, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    },
    remove: (id) => {
      commit((s) => s.objects.some((o) => o.id === id)
        ? { ...s, objects: s.objects.filter((o) => o.id !== id) }
        : s);
      setSelectedId((current) => current === id ? null : current);
    },
    edit: (id, e) => {
      const obj = sceneRef.current.objects.find((o) => o.id === id);
      if (obj?.type === "comment") {
        setCommentDraft({ id, x: obj.x, y: obj.y, text: obj.text });
        setActiveTool("comment");
      } else if (obj) {
        editRef.current(obj, e);
      }
    },
  }));

  const addAtCenter = (obj: { width: number; height: number } & Record<string, unknown>) => {
    const r = viewportRef.current!.getBoundingClientRect();
    const c = toWorld(r.left + r.width / 2, r.top + r.height / 2);
    const id = crypto.randomUUID();
    commit((s) => ({ ...s, objects: [...s.objects, { ...obj, id, x: c.x - obj.width / 2, y: c.y - obj.height / 2 } as unknown as CanvasObject] }));
    setSelectedId(id);
    setActiveTool("hand");
  };

  // картинку сжимаем: меньше лагов и меньше запрос в БД
  const fileInputRef = useRef<HTMLInputElement>(null);
  const handleImageButtonClick = () => fileInputRef.current?.click();
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const half = Math.min(1, 500 / Math.max(c.width, c.height));
    addAtCenter({
      type: "image",
      url: c.toDataURL("image/webp", 0.8),
      width: Math.round(c.width * half),
      height: Math.round(c.height * half),
    });
  };

  // ---------- мышь ----------
  const erase = (p: { x: number; y: number }, clientX: number, clientY: number) => live((s) => {
    const left = s.lines.filter((l) => !nearLine(p.x, p.y, l, 15 / viewRef.current.z + l.size / 2));
    const erasedObjects = new Set<string>();
    stageRef.current?.querySelectorAll<HTMLElement>("[data-canvas-object-id]").forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
        const id = el.dataset.canvasObjectId;
        if (id) erasedObjects.add(id);
      }
    });
    const hasErasedObject = s.objects.some((obj) => erasedObjects.has(obj.id));
    const objects = hasErasedObject ? s.objects.filter((obj) => !erasedObjects.has(obj.id)) : s.objects;
    return left.length === s.lines.length && objects === s.objects ? s : { ...s, lines: left, objects };
  });

  const onMouseDown = (e: React.MouseEvent) => {
    const drawing = activeTool === "pen" || activeTool === "eraser";
    if (e.button === 1 || (e.button === 0 && activeTool === "hand")) {
      e.preventDefault();
      if (textRef.current) handleSaveText();
      setSelectedId(null);
      setIsPanning(true);
      gesture.current = { type: "pan", sx: e.clientX, sy: e.clientY, x: view.x, y: view.y };
    } else if (e.button === 0 && drawing && !readOnly) {
      const p = toWorld(e.clientX, e.clientY);
      if (activeTool === "pen") gesture.current = { type: "draw", line: { points: [p], color: brushColor, size: brushSize } };
      else { snapshot.current = sceneRef.current; gesture.current = { type: "erase" }; erase(p, e.clientX, e.clientY); }
    }
  };

  const onMouseMove = (e: React.MouseEvent) => {
    const g = gesture.current;
    if (!g) return;
    if (g.type === "pan") {
      const x = g.x + e.clientX - g.sx, y = g.y + e.clientY - g.sy;
      setView((v) => ({ ...v, x, y }));
    } else if (g.type === "erase") erase(toWorld(e.clientX, e.clientY), e.clientX, e.clientY);
    else if (g.type === "draw") {
      g.line.points.push(toWorld(e.clientX, e.clientY));
      const ctx = context();
      if (ctx) stroke(ctx, g.line, g.line.points.length - 2);
    } else {
      const o = g.obj, z = viewRef.current.z;
      const dx = (e.clientX - g.sx) / z, dy = (e.clientY - g.sy) / z;
      const a = ((o.rotation ?? 0) * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
      let next: CanvasObject = o;
      if (g.type === "move") next = { ...o, x: o.x + dx, y: o.y + dy };
      else if (g.type === "rotate") {
        const turn = Math.atan2(e.clientY - g.cy, e.clientX - g.cx) - Math.atan2(g.sy - g.cy, g.sx - g.cx);
        next = { ...o, rotation: (o.rotation ?? 0) + (turn * 180) / Math.PI };
      } else if (o.type !== "text" && o.type !== "comment") {
        const width = Math.max(50, o.width + dx * cos + dy * sin);
        const height = Math.max(50, o.height - dx * sin + dy * cos);
        const dw = width - o.width, dh = height - o.height;
        next = { ...o, width, height, x: o.x + (dw * cos - dh * sin - dw) / 2, y: o.y + (dw * sin + dh * cos - dh) / 2 };
      }
      if (dx || dy) live((s) => ({ ...s, objects: s.objects.map((it) => (it.id === o.id ? next : it)) }));
    }
  };

  const onMouseUp = () => {
    const g = gesture.current;
    gesture.current = null;
    setIsPanning(false);
    if (g?.type === "draw" && g.line.points.length > 1) commit((s) => ({ ...s, lines: [...s.lines, g.line] }));
    const before = snapshot.current;
    snapshot.current = null;
    if (before) setH((p) => p.present === before ? p : { past: [...p.past.slice(-49), before], present: p.present, future: [] });
  };

  const onClick = (e: React.MouseEvent) => {
    if (textRef.current) return handleSaveText();
    if (activeTool === "text" && !readOnly) openText({ ...toWorld(e.clientX, e.clientY), html: "" });
    if (activeTool === "comment" && !readOnly && !(e.target as HTMLElement).closest("[data-canvas-object-id]")) {
      setCommentDraft({ ...toWorld(e.clientX, e.clientY), text: "" });
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (readOnly) return;
      if (e.key === "Escape" && commentDraft) {
        cancelComment();
        return;
      }
      if (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return;
      if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        commit((s) => s.objects.some((o) => o.id === selectedId)
          ? { ...s, objects: s.objects.filter((o) => o.id !== selectedId) }
          : s);
        setSelectedId(null);
        return;
      }
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.code !== "KeyZ" && e.code !== "KeyY") return; // работает и в русской раскладке
      e.preventDefault();
      if (e.code === "KeyY" || e.shiftKey) handleRedo(); else handleUndo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [readOnly, selectedId, commentDraft, cancelComment, commit, handleUndo, handleRedo]);

  return {
    readOnly, objects, view, viewportRef, stageRef, canvasRef, actions, isPanning, commit, addAtCenter,
    saveError, retrySave,
    commentDraft, setCommentDraft, saveComment, cancelComment,
    activeTool, setActiveTool, selectedId, brushColor, setBrushColor, brushSize, setBrushSize,
    textInput, textareaRef, ignoreBlurRef, textSettings, fontSizeInput, setFontSizeInput,
    handleEditText, handleSaveText, closeText, handleSettingsChange, applyFontSize,
    fileInputRef, handleImageButtonClick, handleFileChange,
    onMouseDown, onMouseMove, onMouseUp, onClick,
    handleUndo, handleRedo, canUndo: h.past.length > 0, canRedo: h.future.length > 0,
    percent: Math.round(view.z * 100), zoomIn: () => zoomAt(10), zoomOut: () => zoomAt(-10),
  };
}

type Api = ReturnType<typeof useCanvas>;

export function CanvasStage({
  view, activeTool: tool, textInput: t, textSettings: s, commentDraft, setCommentDraft, saveComment, cancelComment,
  actions, canvasRef, closeText, handleSaveText, ignoreBlurRef, isPanning, objects, onClick, onMouseDown, onMouseMove, onMouseUp, readOnly, selectedId, stageRef, textareaRef,
}: Api) {
  const drawing = tool === "pen" || tool === "eraser";
  const cursor = tool === "text" ? "cursor-text" : tool === "pen" ? "cursor-crosshair"
    : tool === "eraser" ? "cursor-cell" : tool === "comment" ? "cursor-crosshair"
      : isPanning ? "cursor-grabbing" : "cursor-default";
  return (
    <div ref={stageRef} className={`relative flex-1 overflow-hidden bg-white ${cursor}`}
      onMouseDown={onMouseDown} onMouseMove={onMouseMove} onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp} onClick={onClick}
      style={{
        backgroundImage: "radial-gradient(circle, #d4d4d8 2px, transparent 1px)",
        backgroundSize: `${32 * view.z}px ${32 * view.z}px`,
        backgroundPosition: `${view.x}px ${view.y}px`,
      }}
    >
      <div className="absolute left-0 top-0 origin-top-left"
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`, pointerEvents: drawing || readOnly ? "none" : undefined }}>
        {objects.map((o) => t?.id === o.id ? null : (
          <ObjectWrapper key={o.id} obj={o} isSelected={selectedId === o.id} actions={actions} />
        ))}
        {t && (
          <div ref={textareaRef} contentEditable suppressContentEditableWarning
            onBlur={() => { if (!ignoreBlurRef.current) handleSaveText(); }}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => { if (e.key === "Escape") closeText(); }}
            style={{
              position: "absolute", left: t.x, top: t.y, width: "max-content", minWidth: 100, minHeight: 32,
              padding: 4, outline: "none", color: "#000", whiteSpace: "pre-wrap", lineHeight: 1.2,
              fontSize: s.fontSize, fontWeight: s.bold ? "bold" : "normal",
              fontStyle: s.italic ? "italic" : "normal", textDecoration: s.underline ? "underline" : "none",
            }}
          />
        )}
      </div>
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      {commentDraft && (
        <form
          className="absolute bottom-24 left-1/2 z-50 w-72 -translate-x-1/2 rounded-xl border border-amber-300 bg-amber-50 p-3 shadow-xl"
          onSubmit={(e) => { e.preventDefault(); saveComment(); }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <label className="mb-2 block text-sm font-medium text-gray-800">
            {commentDraft.id ? "Изменить комментарий" : "Новый комментарий"}
          </label>
          <textarea
            autoFocus
            maxLength={2000}
            rows={3}
            value={commentDraft.text}
            onChange={(e) => setCommentDraft((draft) => draft ? { ...draft, text: e.target.value } : draft)}
            placeholder="Напишите комментарий…"
            className="w-full resize-y rounded-md border border-amber-200 bg-white p-2 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-amber-400"
          />
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" onClick={cancelComment} className="rounded-md px-3 py-1.5 text-sm text-gray-700 hover:bg-amber-100">
              Отмена
            </button>
            <button type="submit" disabled={!commentDraft.text.trim()} className="rounded-md bg-amber-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-600 disabled:opacity-50">
              Сохранить
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function ShapeMenu({ addAtCenter, commit, objects, selectedId }: Api) {
  const [open, setOpen] = useState(false);
  const [color, setColor] = useState("#6B78E5");
  const found = objects.find((o) => o.id === selectedId);
  const selected = found && found.type !== "text" && found.type !== "image" && found.type !== "comment" ? found : null;
  const update = (patch: { color?: string; type?: ShapeType }) => commit((s) => ({
    ...s, objects: s.objects.map((o) => (o.id === selected?.id ? { ...o, ...patch } as CanvasObject : o)),
  }));
  const shapes = [["testRectangle", Square, "Прямоугольник"], ["testCircle", Circle, "Круг"], ["testTriangle", Triangle, "Треугольник"]] as const;
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button title="Фигуры" className={`rounded-md p-2 ${open ? "bg-white text-[#6B78E5]" : "text-white hover:bg-white/20"}`}>
        <Square size={20} />
      </button>
      {open && (
        <div className="absolute bottom-full left-1/2 z-40 w-[200px] -translate-x-1/2 pb-2">
          <div className="rounded-[10px] border border-gray-200 bg-white p-3 shadow-xl">
            <div className="grid grid-cols-6 justify-items-center gap-1.5">
              {COLORS.map((v) => (
                <button key={v} aria-label={v} style={{ backgroundColor: v }}
                  className={`h-5 w-5 rounded-full border ${(selected?.color ?? color) === v ? "ring-2 ring-[#6B78E5]" : "border-gray-300"}`}
                  onClick={() => { setColor(v); if (selected) update({ color: v }); }} />
              ))}
            </div>
            <div className="mt-2 flex justify-center gap-3 border-t border-gray-100 pt-2">
              {shapes.map(([type, Icon, title]) => (
                <button key={type} title={title} className={selected?.type === type ? "text-[#6B78E5]" : "text-gray-700"}
                  onClick={() => selected ? update({ type }) : addAtCenter({ type, color, width: 120, height: 120 })}>
                  <Icon size={24} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
