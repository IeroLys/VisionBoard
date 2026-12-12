import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ProjectForm from '../ProjectForm';
import type { TodoTask } from '@/components/todo-card';

// Импортируем замокированные функции на верхнем уровне (решает проблему с await внутри describe)
import { createCanvas, deleteCanvas, renameCanvas } from '@/lib/actions/canvases';
import { leaveProject, updateProjectDescription } from '@/lib/actions/projects';

// ============================================================================
// 1. МОКИ ЗАВИСИМОСТЕЙ
// ============================================================================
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

vi.mock('@/lib/actions/canvases', () => ({
  createCanvas: vi.fn(),
  deleteCanvas: vi.fn(),
  renameCanvas: vi.fn(),
}));

vi.mock('@/lib/actions/projects', () => ({
  updateProjectDescription: vi.fn(),
  leaveProject: vi.fn(),
}));

vi.mock('@/lib/format', () => ({
  pluralRu: vi.fn((count: number, forms: string[]) => {
    if (count === 1) return forms[0];
    if (count >= 2 && count <= 4) return forms[1];
    return forms[2];
  }),
}));

// ✅ ИСПРАВЛЕНО: Строгая типизация пропсов моков, удаление unused vars (kind, existingCanvs)
vi.mock('@/components/ProjectDescription', () => ({
  default: ({ onSave, initialDescription }: { onSave: (val: string) => Promise<string | undefined>; initialDescription: string }) => (
    <div data-testid="project-description">
      <span>{initialDescription}</span>
      <button data-testid="save-desc-btn" onClick={() => void onSave('New Description')}>
        Save Description
      </button>
    </div>
  ),
}));

vi.mock('@/components/todo-card', () => ({
  default: ({ canvasId }: { canvasId: string }) => <div data-testid={`todo-card-${canvasId}`}>Todo Card</div>,
}));

vi.mock('@/components/item-menu', () => ({
  default: ({ onRename, onDelete }: { onRename: (val: string) => void; onDelete: () => void }) => (
    <div data-testid="item-menu">
      <button data-testid="rename-btn" onClick={() => onRename('Renamed Canvas')}>Rename</button>
      <button data-testid="delete-btn" onClick={onDelete}>Delete</button>
    </div>
  ),
}));

vi.mock('@/components/create-canvas', () => ({
  default: ({ onCreate, onClose }: { onCreate: (val: string) => void; onClose: () => void }) => (
    <div data-testid="create-canvas-modal">
      <button data-testid="confirm-create-btn" onClick={() => onCreate('New Canvas Title')}>Create</button>
      <button data-testid="close-modal-btn" onClick={onClose}>Close</button>
    </div>
  ),
}));

vi.mock('@/components/InviteModal', () => ({
  default: ({ onClose }: { onClose: () => void }) => (
    <div data-testid="invite-modal">
      <button data-testid="close-invite-btn" onClick={onClose}>Close Invite</button>
    </div>
  ),
}));

vi.mock('@/components/dialog', () => ({
  ConfirmDialog: ({ onConfirm, onClose, title }: { onConfirm: () => void; onClose: () => void; title: string }) => (
    <div data-testid="confirm-dialog">
      <h2>{title}</h2>
      <button data-testid="confirm-leave-btn" onClick={onConfirm}>Confirm Leave</button>
      <button data-testid="cancel-leave-btn" onClick={onClose}>Cancel</button>
    </div>
  ),
}));

// ============================================================================
// 2. ТЕСТОВЫЕ ДАННЫЕ
// ============================================================================
const mockCanvases = [
  { id: 'c1', title: 'Canvas 1', tasks: [] as TodoTask[] },
  { id: 'c2', title: 'Canvas 2', tasks: [] as TodoTask[] },
  { id: 'c3', title: 'Canvas 3', tasks: [] as TodoTask[] },
];

const defaultProps = {
  id: 'proj-1',
  title: 'Test Project',
  description: 'Initial desc',
  currentRole: 'owner' as const,
  memberCount: 1,
  initialCanvases: [] as { id: string; title: string; tasks: TodoTask[] }[],
};

// ============================================================================
// 3. ТЕСТЫ
// ============================================================================
describe('Компонент ProjectForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Рендеринг и роли', () => {
    it('корректно рендерится для владельца (owner)', () => {
      render(<ProjectForm {...defaultProps} currentRole="owner" memberCount={1} />);
      
      expect(screen.getByText('Test Project')).toBeInTheDocument();
      expect(screen.getByText('1 участник · Владелец')).toBeInTheDocument();
      
      expect(screen.getByLabelText('Пригласить участников')).toBeInTheDocument();
      expect(screen.getByLabelText('Создать холст')).toBeInTheDocument();
      expect(screen.queryByLabelText('Покинуть доску')).not.toBeInTheDocument();
    });

    it('корректно рендерится для редактора (editor)', () => {
      render(<ProjectForm {...defaultProps} currentRole="editor" memberCount={2} />);
      
      expect(screen.getByText('2 участника · Участник · может редактировать')).toBeInTheDocument();
      
      expect(screen.queryByLabelText('Пригласить участников')).not.toBeInTheDocument();
      expect(screen.getByLabelText('Покинуть доску')).toBeInTheDocument();
      expect(screen.getByLabelText('Создать холст')).toBeInTheDocument();
    });

    it('корректно рендерится для наблюдателя (viewer)', () => {
      render(<ProjectForm {...defaultProps} currentRole="viewer" memberCount={5} />);
      
      expect(screen.getByText('5 участников · Наблюдатель · только просмотр')).toBeInTheDocument();
      
      expect(screen.queryByLabelText('Пригласить участников')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Создать холст')).not.toBeInTheDocument();
      expect(screen.getByLabelText('Покинуть доску')).toBeInTheDocument();
    });
  });

  describe('Управление списком холстов', () => {
    it('показывает пустое состояние, если холстов нет', () => {
      render(<ProjectForm {...defaultProps} currentRole="owner" />);
      expect(screen.getByText(/У вас пока нет холстов/)).toBeInTheDocument();
    });

    it('скрывает кнопку создания в пустом состоянии для viewer', () => {
      render(<ProjectForm {...defaultProps} currentRole="viewer" />);
      expect(screen.getByText('В этом проекте пока нет холстов')).toBeInTheDocument();
      expect(screen.queryByLabelText('Создать холст')).not.toBeInTheDocument();
    });

    it('отображает холсты и кнопку "Посмотреть все", если их >= 3', () => {
      render(<ProjectForm {...defaultProps} initialCanvases={mockCanvases} />);
      
      expect(screen.getByText('Canvas 1')).toBeInTheDocument();
      expect(screen.getByText('Canvas 2')).toBeInTheDocument();
      expect(screen.queryByText('Canvas 3')).not.toBeInTheDocument();
      
      expect(screen.getByText('Посмотреть все холсты (3)')).toBeInTheDocument();
    });

    it('разворачивает и сворачивает список холстов', () => {
      render(<ProjectForm {...defaultProps} initialCanvases={mockCanvases} />);
      
      fireEvent.click(screen.getByText('Посмотреть все холсты (3)'));
      
      expect(screen.getByText('Canvas 3')).toBeInTheDocument();
      expect(screen.getByText('Создать холст')).toBeInTheDocument();
      expect(screen.getByText('Скрыть')).toBeInTheDocument();
      
      fireEvent.click(screen.getByText('Скрыть'));
      
      expect(screen.queryByText('Canvas 3')).not.toBeInTheDocument();
      expect(screen.queryByText('Скрыть')).not.toBeInTheDocument();
    });
  });

  describe('Действия с холстами (CRUD)', () => {
    it('успешно создает новый холст', async () => {
      // ✅ ИСПРАВЛЕНО: Строгое приведение типа вместо 'as any'
      vi.mocked(createCanvas).mockResolvedValue({ 
        ok: true, 
        data: { id: 'c-new', title: 'New Canvas Title' } 
      } as unknown as Awaited<ReturnType<typeof createCanvas>>);

      render(<ProjectForm {...defaultProps} currentRole="owner" />);
      
      fireEvent.click(screen.getByLabelText('Создать холст'));
      expect(screen.getByTestId('create-canvas-modal')).toBeInTheDocument();
      
      fireEvent.click(screen.getByTestId('confirm-create-btn'));
      
      await waitFor(() => {
        expect(createCanvas).toHaveBeenCalledWith('proj-1', 'New Canvas Title');
      });
      
      expect(screen.getByText('New Canvas Title')).toBeInTheDocument();
      expect(screen.queryByTestId('create-canvas-modal')).not.toBeInTheDocument();
    });

    it('успешно переименовывает холст', async () => {
      vi.mocked(renameCanvas).mockResolvedValue({ 
        ok: true, 
        data: { title: 'Renamed Canvas' } 
      } as unknown as Awaited<ReturnType<typeof renameCanvas>>);

      render(<ProjectForm {...defaultProps} currentRole="owner" initialCanvases={[mockCanvases[0]]} />);
      
      fireEvent.click(screen.getByTestId('rename-btn'));
      
      await waitFor(() => {
        expect(renameCanvas).toHaveBeenCalledWith('c1', 'Renamed Canvas');
      });
      
      expect(screen.getByText('Renamed Canvas')).toBeInTheDocument();
    });

    it('успешно удаляет холст', async () => {
      vi.mocked(deleteCanvas).mockResolvedValue({ ok: true } as unknown as Awaited<ReturnType<typeof deleteCanvas>>);

      render(<ProjectForm {...defaultProps} currentRole="owner" initialCanvases={[mockCanvases[0]]} />);
      
      fireEvent.click(screen.getByTestId('delete-btn'));
      
      await waitFor(() => {
        expect(deleteCanvas).toHaveBeenCalledWith('c1');
      });
      
      expect(screen.queryByText('Canvas 1')).not.toBeInTheDocument();
    });
  });

  describe('Действия с проектом', () => {
    it('успешно обновляет описание проекта', async () => {
      vi.mocked(updateProjectDescription).mockResolvedValue({ ok: true } as unknown as Awaited<ReturnType<typeof updateProjectDescription>>);

      render(<ProjectForm {...defaultProps} currentRole="owner" />);
      
      fireEvent.click(screen.getByTestId('save-desc-btn'));
      
      await waitFor(() => {
        expect(updateProjectDescription).toHaveBeenCalledWith('proj-1', 'New Description');
      });
    });

    it('успешно покидает проект (не владелец)', async () => {
      vi.mocked(leaveProject).mockResolvedValue({ ok: true } as unknown as Awaited<ReturnType<typeof leaveProject>>);

      render(<ProjectForm {...defaultProps} currentRole="editor" />);
      
      fireEvent.click(screen.getByLabelText('Покинуть доску'));
      expect(screen.getByTestId('confirm-dialog')).toBeInTheDocument();
      
      fireEvent.click(screen.getByTestId('confirm-leave-btn'));
      
      await waitFor(() => {
        expect(leaveProject).toHaveBeenCalledWith('proj-1');
        expect(mockReplace).toHaveBeenCalledWith('/');
        expect(mockRefresh).toHaveBeenCalled();
      });
    });

    it('отменяет выход из проекта', () => {
      render(<ProjectForm {...defaultProps} currentRole="editor" />);
      
      fireEvent.click(screen.getByLabelText('Покинуть доску'));
      fireEvent.click(screen.getByTestId('cancel-leave-btn'));
      
      expect(screen.queryByTestId('confirm-dialog')).not.toBeInTheDocument();
      expect(leaveProject).not.toHaveBeenCalled();
    });

    it('показывает модальное окно приглашения для владельца', () => {
      render(<ProjectForm {...defaultProps} currentRole="owner" />);
      
      fireEvent.click(screen.getByLabelText('Пригласить участников'));
      expect(screen.getByTestId('invite-modal')).toBeInTheDocument();
      
      fireEvent.click(screen.getByTestId('close-invite-btn'));
      expect(screen.queryByTestId('invite-modal')).not.toBeInTheDocument();
    });
  });
});