import { notFound } from "next/navigation";
import { getCanvas } from "@/lib/actions/canvases";
import CanvasEditor from "@/components/CanvasEditor";
// ✅ 1. Импортируем строгий тип объекта
import type { CanvasObject } from "@/components/canvasObjectTypes/types";

// ✅ 2. Дублируем тип Line локально (чтобы избежать циклических импортов из CanvasEditor)
type Line = {
  points: { x: number; y: number }[];
  color: string;
  size: number;
};

export default async function CanvasPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const canvas = await getCanvas(id);

  if (!canvas) {
    notFound();
  }

  // ✅ 3. Явно указываем TypeScript, что данные из БД соответствуют нашим строгим типам
  const rawData = (canvas.data as { objects: CanvasObject[]; lines: Line[] } | null) ?? { objects: [], lines: [] };
  
  const initialObjects = rawData.objects ?? [];
  const initialLines = rawData.lines ?? [];

  return (
    <CanvasEditor 
      canvasId={canvas.id} 
      canvasTitle={canvas.title} 
      initialTasks={canvas.tasks} 
      projectId={canvas.project.id} 
      readOnly={canvas.currentRole === "viewer"}
      initialObjects={initialObjects}
      initialLines={initialLines}
    />
  );
}