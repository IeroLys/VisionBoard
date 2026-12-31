import { notFound } from "next/navigation";
import { getCanvas } from "@/lib/actions/canvases";
import CanvasEditor from "@/components/CanvasEditor";
import type { CanvasObject } from "@/components/canvasObjectTypes/types";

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