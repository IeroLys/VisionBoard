"use client"

import { useState } from "react"
import { createPortal } from "react-dom"
import { ChevronDown, ChevronUp, X, Pencil } from "lucide-react"
import { createTask, deleteTask, setTaskCompleted, updateTask } from "@/lib/actions/tasks"
import AddTaskModal from "@/components/AddTaskModal"

export type TodoTask = { id: string; title: string; completed: boolean }

interface TodoProps {
  canvasId: string
  initialTasks?: TodoTask[]
  defaultExpanded?: boolean
  hideToggle?: boolean
  isCanvasPage?: boolean
  hideProgress?: boolean
  readOnly?: boolean
}

export default function TodoCard({
  canvasId,
  initialTasks = [],
  defaultExpanded = false,
  hideToggle = false,
  isCanvasPage = false,
  hideProgress = false,
  readOnly = false,
}: TodoProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded)
  const [tasks, setTasks] = useState<TodoTask[]>(initialTasks)
  const sortedTasks = [...tasks].sort((a, b) => Number(a.completed) - Number(b.completed))
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editValue, setEditValue] = useState("")

  const showTasks = hideToggle || isExpanded

  const taskCounter = tasks.length
  const completedCounter = tasks.filter((t) => t.completed).length

  const completedPercent =
    taskCounter === 0 ? 0 : (completedCounter / taskCounter) * 100

  const handleAddTask = async (title: string) => {
    const result = await createTask(canvasId, title)
    if (!result.ok) return result.error
    const { id, completed } = result.data
    setTasks((prev) => [...prev, { id, title: result.data.title, completed }])
    setIsModalOpen(false)
  }

  const handleToggle = async (
    task: TodoTask,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    e.stopPropagation()
    const completed = !task.completed
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, completed } : t))
    )
    const result = await setTaskCompleted(task.id, completed)
    if (!result.ok) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id ? { ...t, completed: task.completed } : t
        )
      )
    }
  }

  const handleDelete = async (taskId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    const result = await deleteTask(taskId)
    if (result.ok) setTasks((prev) => prev.filter((t) => t.id !== taskId))
  }

  const startEdit = (task: TodoTask, e: React.SyntheticEvent) => {
    e.stopPropagation()
    if (readOnly) return
    setEditingId(task.id)
    setEditValue(task.title)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditValue("")
  }

  const saveEdit = async (task: TodoTask) => {
    const title = editValue.trim()
    if (!title || title === task.title) {
      cancelEdit()
      return
    }
    const prevTitle = task.title
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, title } : t)))
    cancelEdit()
    const result = await updateTask(task.id, title)
    if (!result.ok) {
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, title: prevTitle } : t))
      )
    }
  }

  const progressBar = (
    <div
      className={`w-full overflow-hidden rounded-full bg-[#9FCEFF] ${isCanvasPage ? "h-[clamp(1rem,1.8vh,1.5rem)]" : "h-[clamp(1.25rem,2.2vh,2rem)]"}`}
    >
      {completedCounter > 0 && (
        <div
          className="h-full rounded-full bg-main transition-all duration-300"
          style={{ width: `${completedPercent}%` }}
        />
      )}
    </div>
  )

  const listClasses = isCanvasPage
    ? "flex flex-col gap-3 px-2 flex-1 overflow-y-auto h-full"
    : "flex flex-col gap-1 px-2 max-h-[clamp(120px,18vh,180px)] overflow-y-auto scrollbar-hide rounded-[15px]"

  const itemClasses = isCanvasPage
    ? "flex items-center gap-3 h-[clamp(2.25rem,4vh,3rem)] shrink-0 rounded-md px-2 transition-colors hover:bg-gray-100"
    : "flex items-center gap-3 h-[clamp(2rem,3.5vh,2.5rem)] shrink-0 rounded-md px-2 transition-colors hover:bg-gray-100"

  const textClasses = isCanvasPage
    ? "flex-1 text-[clamp(1rem,1.35vw,1.25rem)] font-['Inter']"
    : "flex-1 text-[clamp(0.95rem,1.2vw,1.125rem)]"

  return (
    <>
      <div
        className={`flex flex-col rounded-[15px] bg-white shadow-sm ${isCanvasPage ? "h-full p-[clamp(0.75rem,1.2vw,1rem)]" : "p-[clamp(0.75rem,1.2vw,1rem)]"}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`mb-2 flex shrink-0 items-center bg-white ${hideToggle ? "justify-center" : "justify-between"}`}
        >
          <label
            className="font-['Inter'] text-[clamp(1.25rem,1.8vw,1.75rem)]"
            style={{ color: "#000000" }}
          >
            To do
          </label>
          {!hideToggle && (
            <button
              onClick={(e) => {
                e.stopPropagation()
                setIsExpanded(!isExpanded)
              }}
              aria-label={isExpanded ? "Свернуть" : "Развернуть"}
              className="rounded-full bg-[#9FCEFF] p-3 shadow-sm transition-colors hover:bg-[#7cb2eb]"
            >
              {isExpanded ? (
                <ChevronDown size={20} style={{ color: "#000000" }} />
              ) : (
                <ChevronUp size={20} style={{ color: "#000000" }} />
              )}
            </button>
          )}
        </div>

        {showTasks && (
          <>
            {!readOnly && (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  setIsModalOpen(true)
                }}
                className="mb-3 shrink-0 rounded-[15px] bg-[#9FCEFF] p-3 text-[clamp(0.95rem,1.2vw,1.125rem)] transition-colors hover:bg-[#7cb2eb]"
                style={{ color: "#000000" }}
              >
                Добавить задачу
              </button>
            )}

            {tasks.length > 0 && (
              <ul className={listClasses}>
                {sortedTasks.map((task) => (
                  <li key={task.id} className={itemClasses}>
                    <label className="relative flex shrink-0 cursor-pointer items-center">
                      <input
                        type="checkbox"
                        checked={task.completed}
                        onChange={(e) => handleToggle(task, e)}
                        disabled={readOnly}
                        className="peer sr-only"
                      />
                      <div className="flex h-6 w-6 items-center justify-center rounded-lg border-2 border-[#6B78E5] bg-[#E6F0FF] transition-colors peer-checked:border-[#6B78E5] peer-checked:bg-[#6B78E5]">
                        <svg
                          className="h-4 w-4 text-white opacity-0 transition-opacity peer-checked:opacity-100"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                      </div>
                    </label>

                    {editingId === task.id ? (
                      <input
                        autoFocus
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        onBlur={() => saveEdit(task)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveEdit(task)
                          if (e.key === "Escape") cancelEdit()
                        }}
                        className={`${textClasses} min-w-0 rounded-md border border-[#6B78E5] bg-white px-2 outline-none`}
                        style={{ color: "#000000" }}
                      />
                    ) : (
                      <span
                        className={`${textClasses} truncate ${task.completed ? "line-through" : ""} ${readOnly ? "" : "cursor-text"}`}
                        title={task.title}
                        style={{ color: task.completed ? "#9CA3AF" : "#000000" }}
                        onDoubleClick={(e) => startEdit(task, e)}
                      >
                        {task.title}
                      </span>
                    )}

                    {!readOnly && editingId !== task.id && (
                      <>
                        <button
                          aria-label="Редактировать задачу"
                          onClick={(e) => startEdit(task, e)}
                          className="shrink-0 text-gray-400 transition-colors hover:text-[#6B78E5]"
                        >
                          <Pencil size={18} />
                        </button>
                        <button
                          aria-label="Удалить задачу"
                          onClick={(e) => handleDelete(task.id, e)}
                          className="shrink-0 text-gray-400 transition-colors hover:text-red-500"
                        >
                          <X size={20} />
                        </button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {!hideProgress && (
          <div
            className={`px-2 pt-2 pb-0 text-center ${isCanvasPage ? "mt-auto shrink-0 pt-3" : "mt-2"}`}
          >
            {progressBar}
            <p
              className="mt-2 text-[clamp(0.95rem,1.2vw,1.125rem)]"
              style={{ color: "#000000" }}
            >
              {completedCounter} из {taskCounter}
            </p>
          </div>
        )}
      </div>

      {isModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <AddTaskModal
            onClose={() => setIsModalOpen(false)}
            onAdd={handleAddTask}
          />,
          document.body
        )}
    </>
  )
}