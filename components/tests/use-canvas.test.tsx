import { render, act, fireEvent, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useEffect } from 'react';
import { useCanvas, CanvasStage, type Line } from '../use-canvas';
import type { CanvasObject, TextObjectType } from '../canvasObjectTypes/types';

vi.mock('@/lib/actions/canvases', () => ({
  saveCanvasData: vi.fn().mockResolvedValue({ ok: true }),
  renameCanvas: vi.fn().mockResolvedValue({ ok: true }),
}));

vi.mock('@/components/canvasObjectTypes/ObjectWrapper', () => ({
  default: ({ obj, isSelected }: { obj: CanvasObject; isSelected: boolean }) => (
    <div data-testid={`object-${obj.id}`} data-selected={isSelected} style={{ position: 'absolute', left: obj.x, top: obj.y }}>
      {obj.type}
    </div>
  ),
}));

vi.mock('dompurify', () => ({
  default: {
    sanitize: vi.fn((html: string) => html),
  },
}));

class ResizeObserverMock implements Pick<ResizeObserver, 'observe' | 'unobserve' | 'disconnect'> {
  constructor(callback: ResizeObserverCallback) {
    const mockEntry = {
      contentRect: { 
        width: 800, height: 600, top: 0, left: 0, bottom: 600, right: 800, x: 0, y: 0, toJSON: () => ({}) 
      } as DOMRectReadOnly,
    } as ResizeObserverEntry;
    
    callback([mockEntry], this as unknown as ResizeObserver);
  }
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
vi.stubGlobal('ResizeObserver', ResizeObserverMock);

const mockGetBoundingClientRect = vi.fn(() => ({
  width: 800,
  height: 600,
  top: 0,
  left: 0,
  bottom: 600,
  right: 800,
  x: 0,
  y: 0,
  toJSON: () => ({}),
}));
Element.prototype.getBoundingClientRect = mockGetBoundingClientRect;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('crypto', {
    randomUUID: vi.fn().mockReturnValue('mock-uuid-123'),
  });
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function TestHarness({ 
  objects, 
  lines, 
  readOnly = false,
  onApiReady
}: { 
  objects: CanvasObject[]; 
  lines: Line[]; 
  readOnly?: boolean;
  onApiReady: (api: ReturnType<typeof useCanvas>) => void;
}) {
  const api = useCanvas('test-canvas-id', readOnly, objects, lines);
  
  useEffect(() => {
    onApiReady(api);
  }, [api, onApiReady]);

const { viewportRef, ...stageProps } = api;

return (
  <div data-testid="viewport" ref={viewportRef}>
    <CanvasStage {...stageProps} viewportRef={viewportRef} />
  </div>
);
}

describe('useCanvas & CanvasStage', () => {
  const initialObjects: CanvasObject[] = [
    { id: 'obj-1', type: 'testRectangle', x: 0, y: 0, width: 100, height: 100, color: 'blue' }
  ];
  const initialLines: Line[] = [];

  it('корректно инициализируется с начальными объектами', () => {
    let currentApi: ReturnType<typeof useCanvas> | undefined;
    
    render(
      <TestHarness 
        objects={initialObjects} 
        lines={initialLines} 
        onApiReady={(api) => { currentApi = api; }} 
      />
    );
    
    expect(currentApi).toBeDefined();
    expect(currentApi!.objects).toHaveLength(1);
    expect(currentApi!.objects[0].id).toBe('obj-1');
    expect(currentApi!.percent).toBe(100);
  });

  it('добавляет новый объект в центр через addAtCenter', () => {
    let currentApi: ReturnType<typeof useCanvas> | undefined;
    
    render(
      <TestHarness 
        objects={[]} 
        lines={[]} 
        onApiReady={(api) => { currentApi = api; }} 
      />
    );
    
    act(() => {
      currentApi!.addAtCenter({ type: 'testCircle', color: 'red', width: 100, height: 100 });
    });

    expect(currentApi!.objects).toHaveLength(1);
    const newObj = currentApi!.objects[0];
    expect(newObj.type).toBe('testCircle');
    expect(newObj.id).toBe('mock-uuid-123');
    expect(newObj.x).toBe(350);
    expect(newObj.y).toBe(250);
  });

  it('корректно работает история Undo и Redo', () => {
    let currentApi: ReturnType<typeof useCanvas> | undefined;
    
    render(
      <TestHarness 
        objects={initialObjects} 
        lines={initialLines} 
        onApiReady={(api) => { currentApi = api; }} 
      />
    );

    expect(currentApi!.canUndo).toBe(false);

    act(() => {
      currentApi!.commit((s) => ({
        ...s,
        objects: [
          ...s.objects, 
          { id: 'obj-2', type: 'text', x: 10, y: 10, text: 'Hi', fontSize: 16, bold: false, italic: false, underline: false }
        ],
      }));
    });
    
    expect(currentApi!.objects).toHaveLength(2);
    expect(currentApi!.canUndo).toBe(true);
    expect(currentApi!.canRedo).toBe(false);

    act(() => { currentApi!.handleUndo(); });
    expect(currentApi!.objects).toHaveLength(1);
    expect(currentApi!.objects[0].id).toBe('obj-1');
    expect(currentApi!.canRedo).toBe(true);

    act(() => { currentApi!.handleRedo(); });
    expect(currentApi!.objects).toHaveLength(2);
    expect(currentApi!.objects[1].id).toBe('obj-2');
  });

  it('корректно масштабирует (Zoom In / Zoom Out) с учетом clamp', () => {
    let currentApi: ReturnType<typeof useCanvas> | undefined;
    
    render(
      <TestHarness 
        objects={[]} 
        lines={[]} 
        onApiReady={(api) => { currentApi = api; }} 
      />
    );

    expect(currentApi!.percent).toBe(100);

    act(() => currentApi!.zoomIn());
    expect(currentApi!.percent).toBe(110);

    act(() => currentApi!.zoomOut());
    expect(currentApi!.percent).toBe(100);

    for (let i = 0; i < 100; i++) act(() => currentApi!.zoomOut());
    expect(currentApi!.percent).toBe(20);

    for (let i = 0; i < 100; i++) act(() => currentApi!.zoomIn());
    expect(currentApi!.percent).toBe(500);
  });

  it('открывает и сохраняет текстовый объект (contentEditable)', () => {
    const textObj: CanvasObject = { 
      id: 'text-1', type: 'text', x: 50, y: 50, text: 'Old Text', 
      fontSize: 24, bold: false, italic: false, underline: false 
    };
    
    let currentApi: ReturnType<typeof useCanvas> | undefined;
    
    render(
      <TestHarness 
        objects={[textObj]} 
        lines={[]} 
        onApiReady={(api) => { currentApi = api; }} 
      />
    );

    act(() => {
      currentApi!.handleEditText(textObj);
    });

    expect(currentApi!.textInput).not.toBeNull();
    expect(currentApi!.textInput?.id).toBe('text-1');
    
    const editableDiv = document.querySelector('[contenteditable="true"]') as HTMLDivElement;
    expect(editableDiv).not.toBeNull();
    expect(editableDiv.innerHTML).toBe('Old Text');

    act(() => {
      editableDiv.innerHTML = 'New Text';
      fireEvent.input(editableDiv);
    });

    act(() => {
      fireEvent.blur(editableDiv);
    });

    const updatedObj = currentApi!.objects.find(o => o.id === 'text-1') as TextObjectType;
    expect(updatedObj.text).toBe('New Text');
    expect(currentApi!.textInput).toBeNull();
  });

  it('триггерит автосохранение при изменении сцены (debounce 1000ms)', async () => {
  const { saveCanvasData } = await import('@/lib/actions/canvases');
  let currentApi: ReturnType<typeof useCanvas> | undefined;
  
  render(
    <TestHarness 
      objects={[]} 
      lines={[]} 
      onApiReady={(api) => { currentApi = api; }} 
    />
  );

  act(() => {
    currentApi!.commit((s) => ({
      ...s,
      objects: [...s.objects, { id: 'new-obj', type: 'testRectangle', x: 0, y: 0, width: 10, height: 10 }]
    }));
  });

  expect(saveCanvasData).not.toHaveBeenCalled();

  await act(async () => {
    vi.advanceTimersByTime(1000);
  });

  expect(saveCanvasData).toHaveBeenCalledWith('test-canvas-id', expect.objectContaining({
    objects: expect.arrayContaining([expect.objectContaining({ id: 'new-obj' })])
  }));
});

  it('не позволяет редактировать текст в режиме readOnly', () => {
    const textObj: CanvasObject = { 
      id: 'text-1', type: 'text', x: 50, y: 50, text: 'Old', 
      fontSize: 24, bold: false, italic: false, underline: false 
    };
    
    let currentApi: ReturnType<typeof useCanvas> | undefined;
    
    render(
      <TestHarness 
        objects={[textObj]} 
        lines={[]} 
        readOnly={true}
        onApiReady={(api) => { currentApi = api; }} 
      />
    );

    act(() => {
      currentApi!.handleEditText(textObj);
    });
    
    expect(currentApi!.textInput).toBeNull();
  });

    it('обрабатывает горячие клавиши Undo/Redo (Ctrl+Z / Ctrl+Y)', () => {
    let currentApi: ReturnType<typeof useCanvas> | undefined;
    render(
      <TestHarness 
        objects={initialObjects} 
        lines={[]} 
        onApiReady={(api) => { currentApi = api; }} 
      />
    );

    act(() => {
      currentApi!.commit((s) => ({
        ...s,
        objects: [...s.objects, { id: 'obj-2', type: 'testRectangle', x: 0, y: 0, width: 10, height: 10 }],
      }));
    });
    expect(currentApi!.objects).toHaveLength(2);

    act(() => {
      fireEvent.keyDown(window, { code: 'KeyZ', ctrlKey: true, metaKey: false });
    });
    expect(currentApi!.objects).toHaveLength(1);

    act(() => {
      fireEvent.keyDown(window, { code: 'KeyY', ctrlKey: true, metaKey: false });
    });
    expect(currentApi!.objects).toHaveLength(2);
  });

  it('позволяет переключаться на инструмент рисования и менять настройки кисти', () => {
    let currentApi: ReturnType<typeof useCanvas> | undefined;
    render(
      <TestHarness 
        objects={[]} 
        lines={[]} 
        onApiReady={(api) => { currentApi = api; }} 
      />
    );

    act(() => currentApi!.setActiveTool('pen'));
    act(() => currentApi!.setBrushColor('#FF0000'));
    act(() => currentApi!.setBrushSize(5));

    expect(currentApi!.activeTool).toBe('pen');
    expect(currentApi!.brushColor).toBe('#FF0000');
    expect(currentApi!.brushSize).toBe(5);

    const viewport = screen.getByTestId('viewport');
    act(() => {
      fireEvent.mouseDown(viewport, { button: 0, clientX: 100, clientY: 100 });
      fireEvent.mouseMove(viewport, { clientX: 150, clientY: 150 });
      fireEvent.mouseUp(viewport);
    });
    
    expect(currentApi!.activeTool).toBe('pen');
  });

});