import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import TodoCard, { type TodoTask } from '../todo-card';
import * as taskActions from '@/lib/actions/tasks';

type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

vi.mock('@/lib/actions/tasks', () => ({
  createTask: vi.fn(),
  deleteTask: vi.fn(),
  setTaskCompleted: vi.fn(),
  updateTask: vi.fn(),
}));

vi.mock('@/components/AddTaskModal', () => ({
  default: ({ onClose, onAdd }: { onClose: () => void; onAdd: (title: string) => Promise<void | string> }) => (
    <div data-testid="add-task-modal" role="dialog">
      <button data-testid="mock-add-btn" onClick={() => onAdd('Новая тестовая задача')}>
        Добавить (Mock)
      </button>
      <button data-testid="mock-close-btn" onClick={onClose}>
        Закрыть (Mock)
      </button>
    </div>
  ),
}));

describe('Компонент TodoCard', () => {
  const mockCanvasId = 'canvas-123';

  const mockTasks: TodoTask[] = [
    { id: 'task-1', title: 'Задача 1', completed: false },
    { id: 'task-2', title: 'Задача 2', completed: true },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Рендеринг и базовое поведение', () => {
    it('отображает начальное состояние в свернутом виде (по умолчанию)', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={mockTasks} />);
      expect(screen.getByText('To do')).toBeInTheDocument();
      expect(screen.queryByText('Задача 1')).not.toBeInTheDocument();
      expect(screen.getByText('1 из 2')).toBeInTheDocument();
    });

    it('отображает задачи и кнопку добавления, если defaultExpanded=true', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={mockTasks} defaultExpanded={true} />);
      expect(screen.getByText('Задача 1')).toBeInTheDocument();
      expect(screen.getByText('Добавить задачу')).toBeInTheDocument();
    });

    it('корректно переключает состояние раскрытия/скрытия при клике на кнопку', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={mockTasks} />);
      expect(screen.queryByText('Задача 1')).not.toBeInTheDocument();

      const toggleButton = screen.getByRole('button', { name: /Развернуть/i });
      fireEvent.click(toggleButton);

      expect(screen.getByText('Задача 1')).toBeInTheDocument();

      const collapseButton = screen.getByRole('button', { name: /Свернуть/i });
      fireEvent.click(collapseButton);

      expect(screen.queryByText('Задача 1')).not.toBeInTheDocument();
    });

    it('сортирует задачи: невыполненные сверху, выполненные снизу', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={mockTasks} defaultExpanded={true} />);
      const items = screen.getAllByRole('listitem');
      // Первый элемент — невыполненная задача (Задача 1), вторая — выполненная (Задача 2)
      expect(items[0]).toHaveTextContent('Задача 1');
      expect(items[1]).toHaveTextContent('Задача 2');
    });

    it('выполненные задачи отображаются зачёркнутыми', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={mockTasks} defaultExpanded={true} />);
      const completedTask = screen.getByText('Задача 2');
      expect(completedTask).toHaveClass('line-through');
    });

    it('невыполненные задачи не зачёркнуты', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={mockTasks} defaultExpanded={true} />);
      const activeTask = screen.getByText('Задача 1');
      expect(activeTask).not.toHaveClass('line-through');
    });
  });

  describe('Проп hideToggle', () => {
    it('не показывает кнопку сворачивания, если hideToggle=true', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={mockTasks} hideToggle={true} />);
      expect(screen.queryByRole('button', { name: /Развернуть|Свернуть/i })).not.toBeInTheDocument();
    });

    it('всегда показывает задачи, если hideToggle=true', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={mockTasks} hideToggle={true} />);
      expect(screen.getByText('Задача 1')).toBeInTheDocument();
    });
  });

  describe('Проп hideProgress', () => {
    it('не показывает прогресс-бар и счётчик, если hideProgress=true', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={mockTasks} defaultExpanded={true} hideProgress={true} />);
      expect(screen.queryByText('1 из 2')).not.toBeInTheDocument();
    });
  });

  describe('Проп readOnly', () => {
    it('не показывает кнопку добавления задачи в режиме readOnly', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={mockTasks} defaultExpanded={true} readOnly={true} />);
      expect(screen.queryByText('Добавить задачу')).not.toBeInTheDocument();
    });

    it('не показывает кнопки редактирования и удаления в режиме readOnly', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={mockTasks} defaultExpanded={true} readOnly={true} />);
      expect(screen.queryByRole('button', { name: 'Редактировать задачу' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Удалить задачу' })).not.toBeInTheDocument();
    });

    it('чекбоксы задизейблены в режиме readOnly', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={mockTasks} defaultExpanded={true} readOnly={true} />);
      const checkboxes = screen.getAllByRole('checkbox');
      expect(checkboxes).toHaveLength(2);
      checkboxes.forEach((checkbox) => {
        expect(checkbox).toBeDisabled();
      });
    });

    it('двойной клик не открывает редактирование в режиме readOnly', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={mockTasks} defaultExpanded={true} readOnly={true} />);
      const taskText = screen.getByText('Задача 1');
      fireEvent.doubleClick(taskText);
      expect(screen.queryByDisplayValue('Задача 1')).not.toBeInTheDocument();
    });
  });

  describe('Добавление задачи', () => {
    it('успешно добавляет новую задачу через модальное окно и закрывает его', async () => {
      const newTaskData = {
        id: 'task-3',
        title: 'Новая тестовая задача',
        completed: false,
        createdAt: new Date(),
        canvasId: mockCanvasId,
      };

      vi.mocked(taskActions.createTask).mockResolvedValue({
        ok: true,
        data: newTaskData,
      } as ActionResult<typeof newTaskData>);

      render(<TodoCard canvasId={mockCanvasId} initialTasks={[]} defaultExpanded={true} />);

      fireEvent.click(screen.getByText('Добавить задачу'));
      expect(screen.getByTestId('add-task-modal')).toBeInTheDocument();

      fireEvent.click(screen.getByTestId('mock-add-btn'));

      await waitFor(() => {
        expect(taskActions.createTask).toHaveBeenCalledWith(mockCanvasId, 'Новая тестовая задача');
      });

      expect(screen.getByText('Новая тестовая задача')).toBeInTheDocument();

      await waitFor(() => {
        expect(screen.queryByTestId('add-task-modal')).not.toBeInTheDocument();
      });
    });

    it('не добавляет задачу при ошибке сервера', async () => {
      vi.mocked(taskActions.createTask).mockResolvedValue({
        ok: false,
        error: 'Ошибка сети',
      } as ActionResult<never>);

      render(<TodoCard canvasId={mockCanvasId} initialTasks={[]} defaultExpanded={true} />);

      fireEvent.click(screen.getByText('Добавить задачу'));
      fireEvent.click(screen.getByTestId('mock-add-btn'));

      await waitFor(() => {
        expect(taskActions.createTask).toHaveBeenCalled();
      });

      expect(screen.queryByText('Новая тестовая задача')).not.toBeInTheDocument();
    });

    it('закрывает модальное окно по кнопке закрытия', async () => {
      vi.mocked(taskActions.createTask).mockResolvedValue({
        ok: false,
        error: 'Ошибка',
      } as ActionResult<never>);

      render(<TodoCard canvasId={mockCanvasId} initialTasks={[]} defaultExpanded={true} />);

      fireEvent.click(screen.getByText('Добавить задачу'));
      expect(screen.getByTestId('add-task-modal')).toBeInTheDocument();

      fireEvent.click(screen.getByTestId('mock-close-btn'));

      await waitFor(() => {
        expect(screen.queryByTestId('add-task-modal')).not.toBeInTheDocument();
      });
    });
  });

  describe('Переключение статуса задачи', () => {
    it('успешно переключает статус задачи и обновляет состояние', async () => {
      vi.mocked(taskActions.setTaskCompleted).mockResolvedValue({
        ok: true,
        data: {
          id: 'task-1',
          title: 'Задача 1',
          completed: true,
          createdAt: new Date(),
          canvasId: mockCanvasId,
        },
      } as ActionResult<{ id: string; title: string; completed: boolean; createdAt: Date; canvasId: string }>);

      render(<TodoCard canvasId={mockCanvasId} initialTasks={[mockTasks[0]]} defaultExpanded={true} />);

      const checkbox = screen.getByRole('checkbox') as HTMLInputElement;
      expect(checkbox.checked).toBe(false);

      fireEvent.click(checkbox);
      expect(checkbox.checked).toBe(true); // Оптимистичное обновление

      await waitFor(() => {
        expect(taskActions.setTaskCompleted).toHaveBeenCalledWith('task-1', true);
      });

      expect(screen.getByText('Задача 1')).toHaveClass('line-through');
    });

    it('откатывает статус задачи при ошибке сервера', async () => {
      vi.mocked(taskActions.setTaskCompleted).mockResolvedValue({
        ok: false,
        error: 'Ошибка сети',
      } as ActionResult<never>);

      render(<TodoCard canvasId={mockCanvasId} initialTasks={[mockTasks[0]]} defaultExpanded={true} />);

      const checkbox = screen.getByRole('checkbox') as HTMLInputElement;
      fireEvent.click(checkbox);
      expect(checkbox.checked).toBe(true);

      await waitFor(() => {
        expect(checkbox.checked).toBe(false); // Откат
      });
    });
  });

  describe('Удаление задачи', () => {
    it('успешно удаляет задачу', async () => {
      vi.mocked(taskActions.deleteTask).mockResolvedValue({
        ok: true,
        data: { id: 'task-1' },
      } as ActionResult<{ id: string }>);

      render(<TodoCard canvasId={mockCanvasId} initialTasks={[mockTasks[0]]} defaultExpanded={true} />);

      fireEvent.click(screen.getByRole('button', { name: 'Удалить задачу' }));

      await waitFor(() => {
        expect(taskActions.deleteTask).toHaveBeenCalledWith('task-1');
      });

      expect(screen.queryByText('Задача 1')).not.toBeInTheDocument();
    });
  });

  describe('Редактирование задачи', () => {
    it('открывает редактирование по двойному клику', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={[mockTasks[0]]} defaultExpanded={true} />);

      const taskText = screen.getByText('Задача 1');
      fireEvent.doubleClick(taskText);

      expect(screen.getByDisplayValue('Задача 1')).toBeInTheDocument();
    });

    it('открывает редактирование по клику на карандаш', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={[mockTasks[0]]} defaultExpanded={true} />);

      fireEvent.click(screen.getByRole('button', { name: 'Редактировать задачу' }));

      expect(screen.getByDisplayValue('Задача 1')).toBeInTheDocument();
    });

    it('успешно сохраняет отредактированное название', async () => {
      vi.mocked(taskActions.updateTask).mockResolvedValue({
        ok: true,
        data: {
          id: 'task-1',
          title: 'Новое название',
          completed: false,
          createdAt: new Date(),
          canvasId: mockCanvasId,
        },
      } as ActionResult<{ title: string; id: string; completed: boolean; createdAt: Date; canvasId: string }>);

      render(<TodoCard canvasId={mockCanvasId} initialTasks={[mockTasks[0]]} defaultExpanded={true} />);

      fireEvent.doubleClick(screen.getByText('Задача 1'));
      const input = screen.getByDisplayValue('Задача 1') as HTMLInputElement;

      await act(async () => {
        fireEvent.change(input, { target: { value: 'Новое название' } });
      });

      await act(async () => {
        fireEvent.keyDown(input, { key: 'Enter' });
      });

      await waitFor(() => {
        expect(taskActions.updateTask).toHaveBeenCalledWith('task-1', 'Новое название');
      });

      expect(screen.getByText('Новое название')).toBeInTheDocument();
      expect(screen.queryByDisplayValue('Новое название')).not.toBeInTheDocument();
    });

    it('отменяет редактирование по Escape', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={[mockTasks[0]]} defaultExpanded={true} />);

      fireEvent.doubleClick(screen.getByText('Задача 1'));
      const input = screen.getByDisplayValue('Задача 1');

      fireEvent.keyDown(input, { key: 'Escape' });

      expect(screen.getByText('Задача 1')).toBeInTheDocument();
      expect(screen.queryByDisplayValue('Задача 1')).not.toBeInTheDocument();
    });

    it('отменяет редактирование по blur', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={[mockTasks[0]]} defaultExpanded={true} />);

      fireEvent.doubleClick(screen.getByText('Задача 1'));
      const input = screen.getByDisplayValue('Задача 1');

      fireEvent.blur(input);

      expect(screen.getByText('Задача 1')).toBeInTheDocument();
      expect(screen.queryByDisplayValue('Задача 1')).not.toBeInTheDocument();
    });

    it('не сохраняет, если название не изменилось', async () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={[mockTasks[0]]} defaultExpanded={true} />);

      fireEvent.doubleClick(screen.getByText('Задача 1'));
      const input = screen.getByDisplayValue('Задача 1');

      await act(async () => {
        fireEvent.keyDown(input, { key: 'Enter' });
      });

      expect(taskActions.updateTask).not.toHaveBeenCalled();
    });

    it('не сохраняет пустое название', async () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={[mockTasks[0]]} defaultExpanded={true} />);

      fireEvent.doubleClick(screen.getByText('Задача 1'));
      const input = screen.getByDisplayValue('Задача 1') as HTMLInputElement;

      await act(async () => {
        fireEvent.change(input, { target: { value: '   ' } });
      });

      await act(async () => {
        fireEvent.keyDown(input, { key: 'Enter' });
      });

      expect(taskActions.updateTask).not.toHaveBeenCalled();
    });

    it('откатывает название при ошибке сервера', async () => {
      vi.mocked(taskActions.updateTask).mockResolvedValue({
        ok: false,
        error: 'Ошибка сети',
      } as ActionResult<never>);

      render(<TodoCard canvasId={mockCanvasId} initialTasks={[mockTasks[0]]} defaultExpanded={true} />);

      fireEvent.doubleClick(screen.getByText('Задача 1'));
      const input = screen.getByDisplayValue('Задача 1') as HTMLInputElement;

      await act(async () => {
        fireEvent.change(input, { target: { value: 'Новое название' } });
      });

      await act(async () => {
        fireEvent.keyDown(input, { key: 'Enter' });
      });

      await waitFor(() => {
        expect(taskActions.updateTask).toHaveBeenCalled();
      });

      expect(screen.getByText('Задача 1')).toBeInTheDocument();
    });
  });

  describe('Прогресс-бар и счётчик', () => {
    it('корректно рассчитывает и отображает прогресс-бар и счетчик', () => {
      const tasks: TodoTask[] = [
        { id: '1', title: 'T1', completed: true },
        { id: '2', title: 'T2', completed: true },
        { id: '3', title: 'T3', completed: false },
      ];

      render(<TodoCard canvasId={mockCanvasId} initialTasks={tasks} defaultExpanded={true} />);

      expect(screen.getByText('2 из 3')).toBeInTheDocument();

      const progressBarFill = document.querySelector('.bg-main.h-full.rounded-full') as HTMLElement;
      expect(progressBarFill).toBeInTheDocument();
      expect(progressBarFill).toHaveStyle({ width: '66.66666666666666%' });
    });

    it('обрабатывает пустой список задач (0 из 0)', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={[]} defaultExpanded={true} />);
      expect(screen.getByText('0 из 0')).toBeInTheDocument();

      const progressBarFill = document.querySelector('.bg-main.h-full.rounded-full');
      expect(progressBarFill).not.toBeInTheDocument();
    });

    it('показывает 100% прогресс, когда все задачи выполнены', () => {
      const tasks: TodoTask[] = [
        { id: '1', title: 'T1', completed: true },
        { id: '2', title: 'T2', completed: true },
      ];

      render(<TodoCard canvasId={mockCanvasId} initialTasks={tasks} defaultExpanded={true} />);

      expect(screen.getByText('2 из 2')).toBeInTheDocument();

      const progressBarFill = document.querySelector('.bg-main.h-full.rounded-full') as HTMLElement;
      expect(progressBarFill).toHaveStyle({ width: '100%' });
    });
  });

  describe('Проп isCanvasPage', () => {
    it('рендерится без ошибок с isCanvasPage=true', () => {
      render(<TodoCard canvasId={mockCanvasId} initialTasks={mockTasks} isCanvasPage={true} defaultExpanded={true} />);
      expect(screen.getByText('To do')).toBeInTheDocument();
      expect(screen.getByText('Задача 1')).toBeInTheDocument();
    });
  });
});