import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import MainDashboard from '../MainDashboard';
import * as projectActions from '@/lib/actions/projects';

type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

// ============================================================================
// 1. МОКИ ЗАВИСИМОСТЕЙ
// ============================================================================

vi.mock('@/lib/actions/projects', () => ({
  createProject: vi.fn(),
  renameProject: vi.fn(),
  deleteProject: vi.fn(),
  leaveProject: vi.fn(),
}));

vi.mock('@/lib/format', () => ({
  formatDateRu: (date: string) => {
    const d = new Date(date);
    return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
  },
  pluralRu: (count: number, forms: string[]) => {
    if (count === 1) return forms[0];
    if (count >= 2 && count <= 4) return forms[1];
    return forms[2];
  },
}));

// 3. Мокаем ProfileAvatar (новая фича Маши)
vi.mock('@/components/ProfileAvatar', () => ({
  default: ({ userName, size }: { userName: string; size: number }) => (
    <div data-testid="profile-avatar" style={{ width: size, height: size }}>
      {userName}
    </div>
  ),
}));

// 4. Мокаем дочерние компоненты
vi.mock('@/components/create-project', () => ({
  default: ({ onCreate, onClose }: { onCreate: (name: string) => void; onClose: () => void }) => (
    <div data-testid="create-project-modal" role="dialog">
      <button data-testid="mock-create-btn" onClick={() => onCreate('Новый тестовый проект')}>
        Создать (Mock)
      </button>
      <button data-testid="mock-close-btn" onClick={onClose}>
        Закрыть (Mock)
      </button>
    </div>
  ),
}));

vi.mock('@/components/item-menu', () => ({
  default: ({
    itemTitle,
    onRename,
    onDelete,
    onLeave,
  }: {
    itemTitle: string;
    onRename?: (title: string) => void;
    onDelete?: () => void;
    onLeave?: () => void;
  }) => (
    <div data-testid={`item-menu-${itemTitle}`}>
      {onRename && (
        <button data-testid={`rename-${itemTitle}`} onClick={() => onRename('Переименованный проект')}>
          Переименовать
        </button>
      )}
      {onDelete && (
        <button data-testid={`delete-${itemTitle}`} onClick={() => onDelete()}>
          Удалить
        </button>
      )}
      {onLeave && (
        <button data-testid={`leave-${itemTitle}`} onClick={() => onLeave()}>
          Покинуть
        </button>
      )}
    </div>
  ),
}));

vi.mock('@/components/LogoutButton', () => ({
  default: () => <button aria-label="Выйти">Mocked Logout</button>,
}));

// ============================================================================
// 2. ТЕСТОВЫЕ ДАННЫЕ
// ============================================================================

const mockProjects = [
  {
    id: 'p1',
    title: 'Проект 1',
    canvasCount: 2,
    memberCount: 3,
    role: 'owner' as const,
    createdAt: '2024-01-15T10:00:00.000Z',
  },
  {
    id: 'p2',
    title: 'Проект 2',
    canvasCount: 0,
    memberCount: 1,
    role: 'editor' as const,
    createdAt: '2024-02-20T15:30:00.000Z',
  },
  {
    id: 'p3',
    title: 'Проект 3',
    canvasCount: 5,
    memberCount: 10,
    role: 'viewer' as const,
    createdAt: '2024-03-10T08:00:00.000Z',
  },
];

// ============================================================================
// 3. ТЕСТЫ
// ============================================================================

describe('Компонент MainDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('корректно рендерит пустое состояние и имя пользователя', () => {
    render(<MainDashboard userName="Иван Иванов" />);
    
    expect(screen.getByRole('link', { name: 'Иван Иванов' })).toBeInTheDocument();
    expect(screen.getByText(/У вас пока нет проектов/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Создать проект' })).toBeInTheDocument();
  });

  describe('Пустое состояние', () => {
    it('отображает пустое состояние, если проектов нет', () => {
      render(<MainDashboard />);
      expect(screen.getByText(/У вас пока нет проектов/)).toBeInTheDocument();
    });

    it('отображает кнопку создания проекта в пустом состоянии', () => {
      render(<MainDashboard />);
      expect(screen.getByRole('button', { name: 'Создать проект' })).toBeInTheDocument();
    });

    it('открывает модальное окно при клике на кнопку создания', () => {
      render(<MainDashboard />);
      fireEvent.click(screen.getByRole('button', { name: 'Создать проект' }));
      expect(screen.getByTestId('create-project-modal')).toBeInTheDocument();
    });
  });

  it('успешно создает новый проект через модальное окно и обновляет состояние', async () => {
    vi.mocked(projectActions.createProject).mockResolvedValue({
      ok: true,
      data: {
        id: 'proj-1',
        title: 'Новый тестовый проект',
        description: '',
        inviteToken: null,
        createdAt: new Date('2024-01-01T00:00:00.000Z'),
        updatedAt: new Date('2024-01-01T00:00:00.000Z'),
        userId: 'user-1',
      },
    } as ActionResult<{
      id: string;
      title: string;
      description: string;
      inviteToken: null;
      createdAt: Date;
      updatedAt: Date;
      userId: string;
    }>);

    render(<MainDashboard />);
    
    fireEvent.click(screen.getByRole('button', { name: 'Создать проект' }));
    expect(screen.getByTestId('create-project-modal')).toBeInTheDocument();
    
    fireEvent.click(screen.getByTestId('mock-create-btn'));
    
    await waitFor(() => {
      expect(projectActions.createProject).toHaveBeenCalledWith('Новый тестовый проект');
    });
    
    expect(screen.queryByTestId('create-project-modal')).not.toBeInTheDocument();
    expect(screen.getByText('Новый тестовый проект')).toBeInTheDocument();
    expect(screen.getByText(/0 холстов · создан 01\.01\.2024/)).toBeInTheDocument();
  });

  describe('Переключатель "Посмотреть все / Скрыть"', () => {
    const fourProjects = [
      ...mockProjects,
      { id: 'p4', title: 'Проект 4', canvasCount: 0, memberCount: 1, role: 'owner' as const, createdAt: '2024-04-01T00:00:00.000Z' },
    ];

    it('показывает только 3 проекта по умолчанию', () => {
      render(<MainDashboard initialProjects={fourProjects} />);
      expect(screen.getByText('Проект 3')).toBeInTheDocument();
      expect(screen.queryByText('Проект 4')).not.toBeInTheDocument();
    });

    it('показывает кнопку "Посмотреть все проекты", если проектов больше 3', () => {
      render(<MainDashboard initialProjects={fourProjects} />);
      expect(screen.getByRole('button', { name: /Посмотреть все проекты \(4\)/i })).toBeInTheDocument();
    });

    it('не показывает кнопку "Посмотреть все", если проектов 3 или меньше', () => {
      render(<MainDashboard initialProjects={mockProjects} />);
      expect(screen.queryByRole('button', { name: /Посмотреть все проекты/i })).not.toBeInTheDocument();
    });

    it('разворачивает список при клике на "Посмотреть все"', () => {
      render(<MainDashboard initialProjects={fourProjects} />);
      fireEvent.click(screen.getByRole('button', { name: /Посмотреть все проекты \(4\)/i }));
      expect(screen.getByText('Проект 4')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Скрыть/i })).toBeInTheDocument();
    });

    it('сворачивает список при клике на "Скрыть"', () => {
      render(<MainDashboard initialProjects={fourProjects} />);
      fireEvent.click(screen.getByRole('button', { name: /Посмотреть все проекты \(4\)/i }));
      fireEvent.click(screen.getByRole('button', { name: /Скрыть/i }));
      expect(screen.queryByText('Проект 4')).not.toBeInTheDocument();
    });
  });

  it('успешно переименовывает проект и обновляет состояние', async () => {
    vi.mocked(projectActions.renameProject).mockResolvedValue({
      ok: true,
      data: { 
        id: 'p1', 
        title: 'Переименованный проект',
        description: '',
        inviteToken: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        userId: 'user-1',
      },
    } as ActionResult<{ 
      id: string; 
      title: string; 
      description: string;
      inviteToken: null;
      createdAt: Date; 
      updatedAt: Date; 
      userId: string; 
    }>);

    const initialProjects = [{ id: 'p1', title: 'Старое имя', canvasCount: 0 }];
    render(<MainDashboard initialProjects={initialProjects} />);
    
    fireEvent.click(screen.getByTestId('rename-Старое имя'));
    
    await waitFor(() => {
      expect(projectActions.renameProject).toHaveBeenCalledWith('p1', 'Переименованный проект');
    });
    
    expect(screen.queryByText('Старое имя')).not.toBeInTheDocument();
    expect(screen.getByText('Переименованный проект')).toBeInTheDocument();
  });

  it('успешно удаляет проект и обновляет состояние', async () => {
    vi.mocked(projectActions.deleteProject).mockResolvedValue({
      ok: true,
      data: { id: 'p1' },
    } as ActionResult<{ id: string }>);

    const initialProjects = [{ id: 'p1', title: 'Проект для удаления', canvasCount: 0 }];
    render(<MainDashboard initialProjects={initialProjects} />);
    
    fireEvent.click(screen.getByTestId('delete-Проект для удаления'));
    
    await waitFor(() => {
      expect(projectActions.deleteProject).toHaveBeenCalledWith('p1');
    });
    
    expect(screen.queryByText('Проект для удаления')).not.toBeInTheDocument();
    expect(screen.getByText(/У вас пока нет проектов/i)).toBeInTheDocument();
  });
});