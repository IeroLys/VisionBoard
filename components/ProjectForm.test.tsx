import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ProjectForm from './ProjectForm'; // Укажите правильный путь
import * as projectActions from '@/lib/actions/projects';
import * as canvasActions from '@/lib/actions/canvases';

// Тип для результата серверных действий
type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

// 1. Мокаем next/navigation
const mockPush = vi.fn();
const mockReplace = vi.fn();
const mockRefresh = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    refresh: mockRefresh,
  }),
}));

// 2. Мокаем серверные действия
vi.mock('@/lib/actions/projects', () => ({
  leaveProject: vi.fn(),
  updateProjectDescription: vi.fn(),
}));

vi.mock('@/lib/actions/canvases', () => ({
  createCanvas: vi.fn(),
  renameCanvas: vi.fn(),
  deleteCanvas: vi.fn(),
}));

// 3. Мокаем дочерние компоненты для изоляции логики ProjectForm
vi.mock('@/components/create-canvas', () => ({
  default: ({ onCreate, onClose }: { onCreate: (name: string) => void; onClose: () => void }) => (
    <div data-testid="create-canvas-modal">
      <button data-testid="mock-create-canvas-btn" onClick={() => onCreate('Новый холст')}>
        Создать (Mock)
      </button>
      <button data-testid="mock-close-modal-btn" onClick={onClose}>
        Закрыть (Mock)
      </button>
    </div>
  ),
}));

vi.mock('@/components/dialog', () => ({
  ConfirmDialog: ({ onConfirm, onClose }: { onConfirm: () => void; onClose: () => void }) => (
    <div data-testid="confirm-dialog">
      <button data-testid="mock-confirm-btn" onClick={onConfirm}>
        Подтвердить (Mock)
      </button>
      <button data-testid="mock-cancel-btn" onClick={onClose}>
        Отмена (Mock)
      </button>
    </div>
  ),
}));

vi.mock('@/components/item-menu', () => ({
  default: ({ itemTitle, onRename, onDelete }: { itemTitle: string; onRename?: (t: string) => void; onDelete?: () => void }) => (
    <div data-testid={`item-menu-${itemTitle}`}>
      {onRename && <button data-testid={`rename-${itemTitle}`} onClick={() => onRename('Переименованный')}>Переименовать</button>}
      {onDelete && <button data-testid={`delete-${itemTitle}`} onClick={onDelete}>Удалить</button>}
    </div>
  ),
}));

vi.mock('@/components/todo-card', () => ({
  default: ({ canvasId }: { canvasId: string }) => <div data-testid={`todo-card-${canvasId}`}>TodoCard Mock</div>,
}));

vi.mock('@/components/ProjectDescription', () => ({
  default: () => <div data-testid="project-description">ProjectDescription Mock</div>,
}));

describe('Компонент ProjectForm', () => {
  const projectId = 'proj-123';
  const initialCanvases = [
    { id: 'c1', title: 'Холст 1', tasks: [] },
    { id: 'c2', title: 'Холст 2', tasks: [] },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('корректно отображает интерфейс для ВЛАДЕЛЬЦА (owner)', () => {
    render(
      <ProjectForm
        id={projectId}
        title="Мой проект"
        currentRole="owner"
        memberCount={3}
        initialCanvases={initialCanvases}
      />
    );

    expect(screen.getByText('Мой проект')).toBeInTheDocument();
    expect(screen.getByText('3 участника · Владелец')).toBeInTheDocument();
    
    // Владелец видит кнопку приглашения, но не видит кнопку "Покинуть"
    expect(screen.getByRole('button', { name: /пригласить/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /покинуть/i })).not.toBeInTheDocument();
    
    // Владелец видит кнопку создания холста
    expect(screen.getByRole('button', { name: /создать/i })).toBeInTheDocument();
  });

  it('корректно отображает интерфейс для НАБЛЮДАТЕЛЯ (viewer)', () => {
    render(
      <ProjectForm
        id={projectId}
        title="Мой проект"
        currentRole="viewer"
        memberCount={1}
        initialCanvases={initialCanvases}
      />
    );

    expect(screen.getByText('1 участник · Наблюдатель · только просмотр')).toBeInTheDocument();
    
    // Наблюдатель НЕ видит кнопку приглашения и НЕ видит кнопку создания
    expect(screen.queryByRole('button', { name: /пригласить/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /создать/i })).not.toBeInTheDocument();
    
    // Но наблюдатель МОЖЕТ покинуть проект (так как он не owner)
    expect(screen.getByRole('button', { name: /покинуть/i })).toBeInTheDocument();
  });

  it('успешно создает новый холст и обновляет состояние', async () => {
    vi.mocked(canvasActions.createCanvas).mockResolvedValue({
      ok: true,
      data: {
        id: 'c3',
        data: null,
        title: 'Новый холст',
        createdAt: new Date(),
        updatedAt: new Date(),
        projectId,
        tasks: [],
      },
    });

    render(
      <ProjectForm id={projectId} currentRole="owner" memberCount={1} initialCanvases={[]} />
    );

    // Открываем модалку
    fireEvent.click(screen.getByRole('button', { name: /создать/i }));
    expect(screen.getByTestId('create-canvas-modal')).toBeInTheDocument();

    // Имитируем создание из модалки
    fireEvent.click(screen.getByTestId('mock-create-canvas-btn'));

    await waitFor(() => {
      expect(canvasActions.createCanvas).toHaveBeenCalledWith(projectId, 'Новый холст');
    });

    // Модалка закрылась, холст появился в списке
    expect(screen.queryByTestId('create-canvas-modal')).not.toBeInTheDocument();
    expect(screen.getByText('Новый холст')).toBeInTheDocument();
  });

  it('успешно переименовывает холст', async () => {
    vi.mocked(canvasActions.renameCanvas).mockResolvedValue({
      ok: true,
      data: {
        id: 'c1',
        data: null,
        title: 'Переименованный',
        createdAt: new Date(),
        updatedAt: new Date(),
        projectId,
      },
    } as ActionResult<{ id: string; data: null; title: string; createdAt: Date; updatedAt: Date; projectId: string }>);

    render(
      <ProjectForm id={projectId} currentRole="owner" memberCount={1} initialCanvases={initialCanvases} />
    );

    fireEvent.click(screen.getByTestId('rename-Холст 1'));

    await waitFor(() => {
      expect(canvasActions.renameCanvas).toHaveBeenCalledWith('c1', 'Переименованный');
    });

    expect(screen.queryByText('Холст 1')).not.toBeInTheDocument();
    expect(screen.getByText('Переименованный')).toBeInTheDocument();
  });

  it('успешно удаляет холст', async () => {
    vi.mocked(canvasActions.deleteCanvas).mockResolvedValue({
      ok: true,
      data: { id: 'c1' },
    } as ActionResult<{ id: string }>);

    render(
      <ProjectForm id={projectId} currentRole="owner" memberCount={1} initialCanvases={initialCanvases} />
    );

    fireEvent.click(screen.getByTestId('delete-Холст 1'));

    await waitFor(() => {
      expect(canvasActions.deleteCanvas).toHaveBeenCalledWith('c1');
    });

    expect(screen.queryByText('Холст 1')).not.toBeInTheDocument();
    expect(screen.getByText('Холст 2')).toBeInTheDocument();
  });

  it('корректно работает пагинация "Посмотреть все" / "Скрыть"', () => {
    const manyCanvases = [
      { id: 'c1', title: 'Холст 1', tasks: [] },
      { id: 'c2', title: 'Холст 2', tasks: [] },
      { id: 'c3', title: 'Холст 3', tasks: [] },
    ];

    render(
      <ProjectForm id={projectId} currentRole="owner" memberCount={1} initialCanvases={manyCanvases} />
    );

    // По умолчанию видны только 2
    expect(screen.getByText('Холст 2')).toBeInTheDocument();
    expect(screen.queryByText('Холст 3')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /посмотреть все холсты \(3\)/i })).toBeInTheDocument();

    // Нажимаем "Посмотреть все"
    fireEvent.click(screen.getByRole('button', { name: /посмотреть все холсты \(3\)/i }));

    expect(screen.getByText('Холст 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /скрыть/i })).toBeInTheDocument();

    // Нажимаем "Скрыть"
    fireEvent.click(screen.getByRole('button', { name: /скрыть/i }));

    expect(screen.queryByText('Холст 3')).not.toBeInTheDocument();
  });

  it('успешно покидает проект (для не-владельца)', async () => {
    vi.mocked(projectActions.leaveProject).mockResolvedValue({
      ok: true,
      data: projectId,
    } as ActionResult<string>);

    render(
      <ProjectForm id={projectId} title="Чужой проект" currentRole="editor" memberCount={2} initialCanvases={[]} />
    );

    // Открываем диалог подтверждения
    fireEvent.click(screen.getByRole('button', { name: /покинуть/i }));
    expect(screen.getByTestId('confirm-dialog')).toBeInTheDocument();

    // Подтверждаем
    fireEvent.click(screen.getByTestId('mock-confirm-btn'));

    await waitFor(() => {
      expect(projectActions.leaveProject).toHaveBeenCalledWith(projectId);
    });

    // Проверяем редирект и обновление
    expect(mockReplace).toHaveBeenCalledWith('/');
    expect(mockRefresh).toHaveBeenCalled();
  });

  it('переходит на страницу холста при клике на карточку', () => {
    render(
      <ProjectForm id={projectId} currentRole="owner" memberCount={1} initialCanvases={initialCanvases} />
    );

    const canvasCard = screen.getByText('Холст 1').closest('.cursor-pointer');
    fireEvent.click(canvasCard!);

    expect(mockPush).toHaveBeenCalledWith('/canvas/c1');
  });
});