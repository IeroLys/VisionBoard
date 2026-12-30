"use client";

import { useState, memo } from "react";
import Link from "next/link";
import {
  ArrowLeft, MousePointer2, Pencil, Type, Image as ImageIcon,
  MessageCircle, Check, X, ChevronsRight, ChevronsLeft,
  Minus, Plus, Bold, Italic, Underline, Eraser, Undo2, Redo2,
} from "lucide-react";
import TodoCard, { type TodoTask } from "@/components/todo-card";
import { renameCanvas } from "@/lib/actions/canvases";
import type { CanvasObject } from "@/components/canvasObjectTypes/types";
import { useCanvas, CanvasStage, ShapeMenu, type Line } from "./use-canvas";

declare global {
  interface Window {
    textTooltipTimer: ReturnType<typeof setTimeout>;
    brushTooltipTimer: ReturnType<typeof setTimeout>;
  }
}

const COLORS = ["#000000", "#8B4513", "#808080", "#FF0000", "#FFA500", "#FFD700",
  "#90EE90", "#008000", "#87CEEB", "#0000FF", "#8A2BE2", "#FFC0CB"];

const MemoTodoCard = memo(TodoCard);

const toolClass = (active: boolean) =>
  `p-2 rounded-md transition-colors ${active ? "bg-white text-[#6B78E5]" : "hover:bg-white/20 text-white"}`;
const iconClass = "opacity-60 hover:opacity-100 disabled:opacity-20 transition-opacity text-white";
const popupClass = "bg-white rounded-[10px] shadow-xl border border-gray-200 p-3 flex flex-col gap-3 w-[180px]";

export default function CanvasEditor({
  canvasId,
  canvasTitle: initialTitle,
  initialTasks,
  projectId,
  readOnly = false,
  initialObjects = [],
  initialLines = [],
}: {
  canvasId: string;
  canvasTitle: string;
  initialTasks: TodoTask[];
  projectId: string;
  readOnly?: boolean;
  initialObjects?: CanvasObject[];
  initialLines?: Line[];
}) {
  const [isTodoOpen, setIsTodoOpen] = useState(true);
  const [showBrushTooltip, setShowBrushTooltip] = useState(false);
  const [showTextTooltip, setShowTextTooltip] = useState(false);
  const [title, setTitle] = useState(initialTitle);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editTitleValue, setEditTitleValue] = useState(initialTitle);
  const [titleError, setTitleError] = useState("");

  const handleSaveTitle = async () => {
    if (!editTitleValue.trim()) return setTitleError("Название не может быть пустым");
    if (editTitleValue === title) return setIsEditingTitle(false);
    const result = await renameCanvas(canvasId, editTitleValue);
    if (!result.ok) return setTitleError(result.error);
    setTitle(editTitleValue);
    setIsEditingTitle(false);
    setTitleError("");
  };

  const c = useCanvas(canvasId, readOnly, initialObjects, initialLines);
  const {
    viewportRef, objects, selectedId, activeTool, setActiveTool, brushColor, setBrushColor,
    brushSize, setBrushSize, textSettings, fontSizeInput, setFontSizeInput, ignoreBlurRef,
    handleEditText, applyFontSize, handleSettingsChange, fileInputRef, handleImageButtonClick,
    handleFileChange, handleUndo, handleRedo, canUndo, canRedo, percent, zoomIn, zoomOut,
    saveError, retrySave,
  } = c;

  const taskCounter = initialTasks.length;
  const completedCounter = initialTasks.filter((t) => t.completed).length;
  const completedPercent = taskCounter === 0 ? 0 : (completedCounter / taskCounter) * 100;

  const textStyles = [["bold", Bold], ["italic", Italic], ["underline", Underline]] as const;

  return (
    <div className="flex h-[100dvh] w-full flex-col bg-gray-200 overflow-hidden relative">
      <div className="flex flex-1 relative overflow-hidden" ref={viewportRef}>
        <CanvasStage {...c} />

        <div className={`absolute right-0 top-0 bottom-0 w-[340px] xl:w-[380px] bg-[#E6F0FF] border-l border-main/20 shadow-2xl transition-transform duration-300 ease-in-out z-20 flex flex-col ${isTodoOpen ? "translate-x-0" : "translate-x-full"}`}>
          <button
            onClick={() => setIsTodoOpen(!isTodoOpen)}
            className="absolute top-1/2 -left-9 xl:-left-10 -translate-y-1/2 opacity-40 hover:opacity-100 transition-opacity z-30 text-black"
            title={isTodoOpen ? "Скрыть панель" : "Показать панель"}
          >
            {isTodoOpen ? <ChevronsRight size={36} /> : <ChevronsLeft size={36} />}
          </button>

          <div className="p-4 border-b border-main/10">
            {isEditingTitle && !readOnly ? (
              <div className="flex flex-col gap-2" data-testid="title-edit-form">
                <input
                  data-testid="title-input"
                  type="text"
                  value={editTitleValue}
                  onChange={(e) => { setEditTitleValue(e.target.value); setTitleError(""); }}
                  className="w-full bg-white rounded px-3 py-2 text-[16px] text-black outline-none focus:ring-2 focus:ring-main"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void handleSaveTitle();
                    if (e.key === "Escape") setIsEditingTitle(false);
                  }}
                />
                <div className="flex justify-center gap-2">
                  <button 
                    data-testid="save-title-btn"
                    onClick={() => void handleSaveTitle()} 
                    className="p-1 bg-white rounded hover:bg-gray-100 text-black"
                  >
                    <Check size={18} />
                  </button>
                  <button 
                    data-testid="cancel-title-btn"
                    onClick={() => setIsEditingTitle(false)} 
                    className="p-1 bg-white rounded hover:bg-gray-100 text-black"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
            ) : (
              <div
                data-testid="title-display"
                onClick={() => { if (readOnly) return; setEditTitleValue(title); setIsEditingTitle(true); }}
                className={`bg-[#9FCEFF] rounded-[15px] px-4 py-2 text-center ${readOnly ? "" : "cursor-pointer hover:bg-[#7cb2eb] transition-colors"}`}
                title={readOnly ? "Только просмотр" : "Нажмите, чтобы изменить название"}
              >
                <h2 className="text-[18px] font-['Inter'] font-medium text-black truncate">{title}</h2>
              </div>
            )}
            {titleError && <p className="text-red-500 text-[12px] mt-1 text-center" data-testid="title-error">{titleError}</p>}
          </div>

          <div className="flex-1 overflow-y-auto p-4 pb-0">
            <MemoTodoCard canvasId={canvasId} initialTasks={initialTasks} hideToggle isCanvasPage hideProgress readOnly={readOnly} />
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

      {saveError && !readOnly && (
        <div
          role="alert"
          aria-live="assertive"
          className="absolute bottom-24 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-xl bg-red-700 px-4 py-3 text-sm text-white shadow-lg"
        >
          <span>Не удалось сохранить изменения</span>
          <button
            type="button"
            onClick={retrySave}
            className="rounded-md bg-white/20 px-3 py-1 font-medium hover:bg-white/30"
          >
            Повторить
          </button>
        </div>
      )}

      <div className={`absolute bottom-6 left-1/2 -translate-x-1/2 w-[min(600px,calc(100vw-32px))] bg-[#6B78E5] rounded-[15px] px-4 xl:px-8 py-2 flex items-center justify-evenly shadow-lg z-30 transition-all duration-300 ${isTodoOpen ? "xl:left-[calc(50%-190px)]" : ""}`}>
        <Link href={`/project/${projectId}`} className="p-2 bg-white/20 hover:bg-white/40 rounded-md transition-colors text-white" title="Назад к проекту">
          <ArrowLeft size={20} />
        </Link>

        {!readOnly && (
          <>
            <div className="w-px h-6 bg-white/30" />

            <button onClick={() => setActiveTool("hand")} className={toolClass(activeTool === "hand")} title="Курсор">
              <MousePointer2 size={20} />
            </button>

            <div
              className="relative"
              onMouseEnter={() => { clearTimeout(window.brushTooltipTimer); setShowBrushTooltip(true); }}
              onMouseLeave={() => { window.brushTooltipTimer = setTimeout(() => setShowBrushTooltip(false), 200); }}
            >
              <button onClick={() => setActiveTool("pen")} className={toolClass(activeTool === "pen")} title="Кисточка">
                <Pencil size={20} />
              </button>
              {showBrushTooltip && (
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 pb-2 z-40">
                  <div className={popupClass}>
                    <div className="flex flex-wrap gap-1">
                      {COLORS.map((color) => (
                        <button
                          key={color}
                          aria-label={color}
                          onClick={() => setBrushColor(color)}
                          className={`w-5 h-5 rounded-full border ${brushColor === color ? "border-main ring-2 ring-main/30" : "border-gray-300"}`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                    <div className="flex justify-between text-[12px] text-gray-600">
                      <span>Толщина:</span>
                      <span className="text-black font-medium">{brushSize}px</span>
                    </div>
                    <input type="range" min="1" max="30" value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} className="w-full accent-[#6B78E5]" />
                  </div>
                </div>
              )}
            </div>

            <button onClick={() => setActiveTool("eraser")} className={toolClass(activeTool === "eraser")} title="Ластик">
              <Eraser size={20} />
            </button>

            <div
              className="relative"
              onMouseEnter={() => { clearTimeout(window.textTooltipTimer); setShowTextTooltip(true); }}
              onMouseLeave={() => { window.textTooltipTimer = setTimeout(() => setShowTextTooltip(false), 200); }}
            >
              <button
                onClick={() => {
                  setActiveTool("text");
                  const obj = objects.find((o) => o.id === selectedId);
                  if (obj?.type === "text") handleEditText(obj);
                }}
                className={toolClass(activeTool === "text")}
                title="Добавить текст"
              >
                <Type size={20} />
              </button>
              {showTextTooltip && (
                <div
                  className="absolute bottom-full left-1/2 -translate-x-1/2 pb-2 z-40"
                  onMouseEnter={() => { ignoreBlurRef.current = true; }}
                  onMouseLeave={() => { ignoreBlurRef.current = false; }}
                  onMouseDown={(e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); }}
                >
                  <div className={popupClass}>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[12px] text-gray-600">Размер:</span>
                      <div className="flex items-center border rounded overflow-hidden">
                        <button onClick={() => applyFontSize(Math.max(10, textSettings.fontSize - 2))} className="px-2 py-1 bg-gray-50 hover:bg-gray-200 text-black text-xs font-bold">-</button>
                        <input
                          type="text"
                          value={fontSizeInput}
                          onChange={(e) => setFontSizeInput(e.target.value.replace(/\D/g, ""))}
                          onBlur={() => applyFontSize(fontSizeInput)}
                          onKeyDown={(e) => { if (e.key === "Enter") applyFontSize(fontSizeInput); }}
                          className="w-8 text-center text-black text-[13px] outline-none bg-transparent"
                        />
                        <button onClick={() => applyFontSize(Math.min(150, textSettings.fontSize + 2))} className="px-2 py-1 bg-gray-50 hover:bg-gray-200 text-black text-xs font-bold">+</button>
                      </div>
                    </div>
                    <div className="flex gap-2 justify-center">
                      {textStyles.map(([key, Icon]) => (
                        <button
                          key={key}
                          onClick={() => handleSettingsChange(key, !textSettings[key])}
                          className={`p-1 rounded ${textSettings[key] ? "bg-main text-white" : "bg-gray-100 text-black"}`}
                        >
                          <Icon size={16} />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button className={toolClass(false)} title="Вставить изображение" onClick={handleImageButtonClick}>
              <ImageIcon size={20} />
            </button>
            <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
            <ShapeMenu {...c} />
            <button onClick={() => setActiveTool("comment")} className={toolClass(activeTool === "comment")} title="Комментарии: нажмите на холст, чтобы добавить">
              <MessageCircle size={20} />
            </button>

            <div className="w-px h-6 bg-white/30" />
            <button onClick={handleUndo} disabled={!canUndo} className={iconClass} title="Отменить (Ctrl+Z)">
              <Undo2 size={20} />
            </button>
            <button onClick={handleRedo} disabled={!canRedo} className={iconClass} title="Повторить (Ctrl+Y)">
              <Redo2 size={20} />
            </button>
          </>
        )}

        <div className="w-px h-6 bg-white/30" />
        <div className="flex items-center gap-2 text-white">
          <button type="button" onClick={zoomOut} disabled={percent <= 20} aria-label="Уменьшить" className={iconClass}><Minus size={18} /></button>
          <span className="text-[14px] font-['Inter'] select-none">{percent}%</span>
          <button type="button" onClick={zoomIn} disabled={percent >= 500} aria-label="Увеличить" className={iconClass}><Plus size={18} /></button>
        </div>
      </div>
    </div>
  );
}