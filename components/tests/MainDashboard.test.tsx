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

  describe('Рендеринг шапки', () => {
    it('отображает заголовок Vision Board', () => {
      render(<MainDashboard />);
      expect(screen.getByText('Vision Board')).toBeInTheDocument();
    });

    it('отображает имя пользователя, если передано', () => {
      render(<MainDashboard userName="Иван Иванов" />);
      expect(screen.getByText('Иван Иванов')).toBeInTheDocument();
    });

    it('отображает "Имя пользователя", если userName не передан', () => {
      render(<MainDashboard />);
      expect(screen.getByText('Имя пользователя')).toBeInTheDocument();
    });

    it('имя пользователя является ссылкой на /user', () => {
      render(<MainDashboard userName="Иван Иванов" />);
      const link = screen.getByText('Иван Иванов').closest('a');
      expect(link).toHaveAttribute('href', '/user');
    });

    it('отображает кнопку настроек', () => {
      render(<MainDashboard />);
      expect(screen.getByRole('button', { name: 'Настройки' })).toBeInTheDocument();
    });

    it('отображает кнопку выхода', () => {
      render(<MainDashboard />);
      expect(screen.getByRole('button', { name: 'Выйти' })).toBeInTheDocument();
    });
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

  describe('Отображение проектов', () => {
    it('отображает проекты из initialProjects', () => {
      render(<MainDashboard initialProjects={mockProjects} />);
      expect(screen.getByText('Проект 1')).toBeInTheDocument();
      expect(screen.getByText('Проект 2')).toBeInTheDocument();
      expect(screen.getByText('Проект 3')).toBeInTheDocument();
    });

    it('отображает роль "Мой проект · владелец" для owner', () => {
      render(<MainDashboard initialProjects={[mockProjects[0]]} />);
      expect(screen.getByText(/Мой проект · владелец/)).toBeInTheDocument();
    });

    it('отображает роль "Участвую · могу редактировать" для editor', () => {
      render(<MainDashboard initialProjects={[mockProjects[1]]} />);
      expect(screen.getByText(/Участвую · могу редактировать/)).toBeInTheDocument();
    });

    it('отображает роль "Участвую · только просмотр" для viewer', () => {
      render(<MainDashboard initialProjects={[mockProjects[2]]} />);
      expect(screen.getByText(/Участвую · только просмотр/)).toBeInTheDocument();
    });

    it('отображает количество холстов', () => {
      render(<MainDashboard initialProjects={[mockProjects[0]]} />);
      expect(screen.getByText(/2 холста/)).toBeInTheDocument();
    });

    it('отображает количество холстов', () => {
      render(<MainDashboard initialProjects={[mockProjects[0]]} />);
      expect(screen.getByText(/2 холста/)).toBeInTheDocument();
    });

    it('отображает дату создания', () => {
      render(<MainDashboard initialProjects={[mockProjects[0]]} />);
      expect(screen.getByText(/создан 15\.01\.2024/)).toBeInTheDocument();
    });

    it('проект является ссылкой на /project/[id]', () => {
      render(<MainDashboard initialProjects={[mockProjects[0]]} />);
      const link = screen.getByText('Проект 1').closest('a');
      expect(link).toHaveAttribute('href', '/project/p1');
    });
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

  describe('Создание проекта', () => {
    it('успешно создаёт проект и добавляет его в список', async () => {
      vi.mocked(projectActions.createProject).mockResolvedValue({
        ok: true,
        data: {
          id: 'p-new',
          title: 'Новый тестовый проект',
          description: '',
          createdAt: new Date('2024-05-01T10:00:00.000Z'),
          updatedAt: new Date('2024-05-01T10:00:00.000Z'),
          userId: 'user-1',
        },
      } as ActionResult<{ id: string; title: string; description: string; createdAt: Date; updatedAt: Date; userId: string }>);

      render(<MainDashboard />);

      fireEvent.click(screen.getByRole('button', { name: 'Создать проект' }));
      expect(screen.getByTestId('create-project-modal')).toBeInTheDocument();

      fireEvent.click(screen.getByTestId('mock-create-btn'));

      await waitFor(() => {
        expect(projectActions.createProject).toHaveBeenCalledWith('Новый тестовый проект');
      });

      expect(screen.queryByTestId('create-project-modal')).not.toBeInTheDocument();
      expect(screen.getByText('Новый тестовый проект')).toBeInTheDocument();
    });

    it('не добавляет проект при ошибке сервера', async () => {
      vi.mocked(projectActions.createProject).mockResolvedValue({
        ok: false,
        error: 'Ошибка',
      } as ActionResult<never>);

      render(<MainDashboard />);

      fireEvent.click(screen.getByRole('button', { name: 'Создать проект' }));
      fireEvent.click(screen.getByTestId('mock-create-btn'));

      await waitFor(() => {
        expect(projectActions.createProject).toHaveBeenCalled();
      });

      expect(screen.queryByText('Новый тестовый проект')).not.toBeInTheDocument();
    });

    it('закрывает модальное окно по кнопке закрытия', async () => {
      vi.mocked(projectActions.createProject).mockResolvedValue({
        ok: false,
        error: 'Ошибка',
      } as ActionResult<never>);

      render(<MainDashboard />);

      fireEvent.click(screen.getByRole('button', { name: 'Создать проект' }));
      expect(screen.getByTestId('create-project-modal')).toBeInTheDocument();

      fireEvent.click(screen.getByTestId('mock-close-btn'));

      await waitFor(() => {
        expect(screen.queryByTestId('create-project-modal')).not.toBeInTheDocument();
      });
    });
  });

  describe('Переименование проекта', () => {
    it('успешно переименовывает проект', async () => {
      vi.mocked(projectActions.renameProject).mockResolvedValue({
        ok: true,
        data: {
          id: 'p1',
          title: 'Переименованный проект',
          description: '',
          createdAt: new Date('2024-01-15T10:00:00.000Z'),
          updatedAt: new Date('2024-01-15T10:00:00.000Z'),
          userId: 'user-1',
        },
      } as ActionResult<{ title: string; id: string; description: string; createdAt: Date; updatedAt: Date; userId: string }>);

      render(<MainDashboard initialProjects={[mockProjects[0]]} />);

      fireEvent.click(screen.getByTestId('rename-Проект 1'));

      await waitFor(() => {
        expect(projectActions.renameProject).toHaveBeenCalledWith('p1', 'Переименованный проект');
      });

      expect(screen.queryByText('Проект 1')).not.toBeInTheDocument();
      expect(screen.getByText('Переименованный проект')).toBeInTheDocument();
    });

    it('не показывает кнопку переименования для viewer', () => {
      render(<MainDashboard initialProjects={[mockProjects[2]]} />);
      expect(screen.queryByTestId('rename-Проект 3')).not.toBeInTheDocument();
    });

    it('показывает кнопку переименования для editor', () => {
      render(<MainDashboard initialProjects={[mockProjects[1]]} />);
      expect(screen.getByTestId('rename-Проект 2')).toBeInTheDocument();
    });
  });

  describe('Удаление проекта', () => {
    it('успешно удаляет проект', async () => {
      vi.mocked(projectActions.deleteProject).mockResolvedValue({
        ok: true,
        data: { id: 'p1' },
      } as ActionResult<{ id: string }>);

      render(<MainDashboard initialProjects={[mockProjects[0]]} />);

      fireEvent.click(screen.getByTestId('delete-Проект 1'));

      await waitFor(() => {
        expect(projectActions.deleteProject).toHaveBeenCalledWith('p1');
      });

      expect(screen.queryByText('Проект 1')).not.toBeInTheDocument();
    });

    it('не показывает кнопку удаления для не-owner', () => {
      render(<MainDashboard initialProjects={[mockProjects[1]]} />);
      expect(screen.queryByTestId('delete-Проект 2')).not.toBeInTheDocument();
    });

    it('показывает кнопку удаления для owner', () => {
      render(<MainDashboard initialProjects={[mockProjects[0]]} />);
      expect(screen.getByTestId('delete-Проект 1')).toBeInTheDocument();
    });
  });

  describe('Покидание проекта', () => {
    it('успешно покидает проект (для editor)', async () => {
      vi.mocked(projectActions.leaveProject).mockResolvedValue({
        ok: true,
        data: 'p2',
      } as ActionResult<string>);

      render(<MainDashboard initialProjects={[mockProjects[1]]} />);

      fireEvent.click(screen.getByTestId('leave-Проект 2'));

      await waitFor(() => {
        expect(projectActions.leaveProject).toHaveBeenCalledWith('p2');
      });

      expect(screen.queryByText('Проект 2')).not.toBeInTheDocument();
    });

    it('успешно покидает проект (для viewer)', async () => {
      vi.mocked(projectActions.leaveProject).mockResolvedValue({
        ok: true,
        data: 'p3',
      } as ActionResult<string>);

      render(<MainDashboard initialProjects={[mockProjects[2]]} />);

      fireEvent.click(screen.getByTestId('leave-Проект 3'));

      await waitFor(() => {
        expect(projectActions.leaveProject).toHaveBeenCalledWith('p3');
      });

      expect(screen.queryByText('Проект 3')).not.toBeInTheDocument();
    });

    it('не показывает кнопку "Покинуть" для owner', () => {
      render(<MainDashboard initialProjects={[mockProjects[0]]} />);
      expect(screen.queryByTestId('leave-Проект 1')).not.toBeInTheDocument();
    });

    it('показывает кнопку "Покинуть" для editor', () => {
      render(<MainDashboard initialProjects={[mockProjects[1]]} />);
      expect(screen.getByTestId('leave-Проект 2')).toBeInTheDocument();
    });

    it('показывает кнопку "Покинуть" для viewer', () => {
      render(<MainDashboard initialProjects={[mockProjects[2]]} />);
      expect(screen.getByTestId('leave-Проект 3')).toBeInTheDocument();
    });
  });

  describe('Кнопка создания проекта (не в пустом состоянии)', () => {
    it('показывает кнопку создания проекта рядом со списком', () => {
      render(<MainDashboard initialProjects={mockProjects} />);
      expect(screen.getAllByRole('button', { name: 'Создать проект' }).length).toBeGreaterThan(0);
    });

    it('открывает модальное окно при клике на кнопку создания', () => {
      render(<MainDashboard initialProjects={mockProjects} />);
      const createButtons = screen.getAllByRole('button', { name: 'Создать проект' });
      fireEvent.click(createButtons[0]);
      expect(screen.getByTestId('create-project-modal')).toBeInTheDocument();
    });
  });
});