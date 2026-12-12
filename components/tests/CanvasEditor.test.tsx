import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CanvasEditor from '../CanvasEditor';
import type { TodoTask } from '@/components/todo-card';
import '@testing-library/jest-dom/vitest'; 

// ============================================================================
// 1. МОКИ (Верхнеуровневые - гарантируют отсутствие undefined)
// ============================================================================
vi.mock('@/lib/actions/canvases', () => ({
  renameCanvas: vi.fn(),
}));

const mockSetActiveTool = vi.fn();
const mockZoomIn = vi.fn();
const mockZoomOut = vi.fn();

// ✅ ИСПРАВЛЕНО: Абсолютный путь (@/components/...) и правильный синтаксис mockImplementation
vi.mock('@/components/use-canvas', () => {
  return {
    useCanvas: vi.fn().mockImplementation(() => ({
      viewportRef: { current: null },
      objects: [],
      selectedId: null,
      activeTool: 'hand',
      setActiveTool: mockSetActiveTool,
      brushColor: '#000000',
      setBrushColor: vi.fn(),
      brushSize: 3,
      setBrushSize: vi.fn(),
      textSettings: { fontSize: 24, bold: false, italic: false, underline: false },
      fontSizeInput: '24',
      setFontSizeInput: vi.fn(),
      ignoreBlurRef: { current: false },
      handleEditText: vi.fn(),
      applyFontSize: vi.fn(),
      handleSettingsChange: vi.fn(),
      fileInputRef: { current: null },
      handleImageButtonClick: vi.fn(),
      handleFileChange: vi.fn(),
      handleUndo: vi.fn(),
      handleRedo: vi.fn(),
      canUndo: false,
      canRedo: false,
      percent: 100,
      zoomIn: mockZoomIn,
      zoomOut: mockZoomOut,
    })),
    CanvasStage: () => <div data-testid="canvas-stage">Canvas Stage</div>,
    ShapeMenu: () => <div data-testid="shape-menu">Shape Menu</div>,
  };
});

vi.mock('@/components/todo-card', () => ({
  default: () => <div data-testid="todo-card">Todo Card</div>,
}));

// ============================================================================
// 2. ДАННЫЕ
// ============================================================================
const mockTasks: TodoTask[] = [
  { id: 't-1', title: 'Сделать дизайн', completed: false },
  { id: 't-2', title: 'Написать тесты', completed: true },
];

const defaultProps = {
  canvasId: 'canvas-123',
  canvasTitle: 'Мой Холст',
  initialTasks: mockTasks,
  projectId: 'proj-1',
  initialObjects: [],
  initialLines: [],
};

// ============================================================================
// 3. ТЕСТЫ
// ============================================================================
describe('CanvasEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    
    if (typeof window !== 'undefined') {
      window.brushTooltipTimer = undefined as unknown as ReturnType<typeof setTimeout>;
      window.textTooltipTimer = undefined as unknown as ReturnType<typeof setTimeout>;
    }
  });

  it('корректно отображает начальные данные', () => {
    render(<CanvasEditor {...defaultProps} />);
    expect(screen.getByTestId('title-display')).toHaveTextContent('Мой Холст');
    expect(screen.getByTestId('todo-card')).toBeInTheDocument();
    expect(screen.getByText('1 из 2')).toBeInTheDocument();
  });

  it('переключает видимость боковой панели задач', () => {
    render(<CanvasEditor {...defaultProps} />);
    fireEvent.click(screen.getByTitle('Скрыть панель'));
    expect(screen.getByTitle('Показать панель')).toBeInTheDocument();
  });

  it('позволяет редактировать название холста (успешный сценарий)', async () => {
    const { renameCanvas } = await import('@/lib/actions/canvases');
    vi.mocked(renameCanvas).mockResolvedValue({
      ok: true,
      data: { 
        id: 'canvas-123', 
        title: 'Новое Название', 
        projectId: 'proj-1', 
        data: null, 
        createdAt: new Date(), 
        updatedAt: new Date() 
      }
    });

    render(<CanvasEditor {...defaultProps} />);

    fireEvent.click(screen.getByTestId('title-display'));
    
    const input = screen.getByTestId('title-input');
    fireEvent.change(input, { target: { value: 'Новое Название' } });
    
    fireEvent.click(screen.getByTestId('save-title-btn'));

    await waitFor(() => {
      expect(renameCanvas).toHaveBeenCalledWith('canvas-123', 'Новое Название');
    });

    expect(screen.queryByTestId('title-input')).not.toBeInTheDocument();
    expect(screen.getByTestId('title-display')).toHaveTextContent('Новое Название');
  });

  it('показывает ошибку при попытке сохранить пустое название', () => {
    render(<CanvasEditor {...defaultProps} />);

    fireEvent.click(screen.getByTestId('title-display'));
    const input = screen.getByTestId('title-input');
    
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.click(screen.getByTestId('save-title-btn'));

    expect(screen.getByTestId('title-error')).toHaveTextContent('Название не может быть пустым');
    expect(screen.getByTestId('title-input')).toBeInTheDocument();
  });

  it('отменяет редактирование названия по кнопке отмены', () => {
    render(<CanvasEditor {...defaultProps} />);

    fireEvent.click(screen.getByTestId('title-display'));
    const input = screen.getByTestId('title-input');
    
    fireEvent.change(input, { target: { value: 'Игнорируемое название' } });
    fireEvent.click(screen.getByTestId('cancel-title-btn'));

    expect(screen.queryByTestId('title-input')).not.toBeInTheDocument();
    expect(screen.getByTestId('title-display')).toHaveTextContent('Мой Холст');
  });

  it('переключает активные инструменты через тулбар', () => {
    render(<CanvasEditor {...defaultProps} />);

    fireEvent.click(screen.getByTitle('Курсор'));
    expect(mockSetActiveTool).toHaveBeenCalledWith('hand');

    fireEvent.click(screen.getByTitle('Кисточка'));
    expect(mockSetActiveTool).toHaveBeenCalledWith('pen');

    fireEvent.click(screen.getByTitle('Ластик'));
    expect(mockSetActiveTool).toHaveBeenCalledWith('eraser');
  });

  it('показывает тултип настроек кисти при наведении', () => {
    vi.useFakeTimers();
    render(<CanvasEditor {...defaultProps} />);

    const penContainer = screen.getByTitle('Кисточка').parentElement!;
    
    fireEvent.mouseEnter(penContainer);
    expect(screen.getByText('Толщина:')).toBeInTheDocument();
    
    fireEvent.mouseLeave(penContainer);
    expect(screen.getByText('Толщина:')).toBeInTheDocument(); // Еще виден
    
    act(() => {
      vi.advanceTimersByTime(200);
    });
    
    expect(screen.queryByText('Толщина:')).not.toBeInTheDocument();
    
    vi.useRealTimers();
  });

  it('корректно работает в режиме readOnly', () => {
    render(<CanvasEditor {...defaultProps} readOnly={true} />);

    expect(screen.queryByTitle('Курсор')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Кисточка')).not.toBeInTheDocument();

    const titleContainer = screen.getByTestId('title-display');
    expect(titleContainer).toHaveAttribute('title', 'Только просмотр');
    
    fireEvent.click(titleContainer);
    expect(screen.queryByTestId('title-input')).not.toBeInTheDocument();
  });

  it('управляет масштабом (Zoom) и вызывает соответствующие функции', () => {
    render(<CanvasEditor {...defaultProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Увеличить' }));
    expect(mockZoomIn).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Уменьшить' }));
    expect(mockZoomOut).toHaveBeenCalled();
  });
});