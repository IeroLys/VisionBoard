import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import InviteModal from '../InviteModal';

// 1. Мокаем next/image БЕЗ any
vi.mock('next/image', () => {
  const MockImage = (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    <img {...props} alt={props.alt || 'mocked-image'} />
  );
  return { default: MockImage };
});

const mockGenerateInviteToken = vi.fn();
const mockGetProjectMembers = vi.fn();
const mockRemoveProjectMember = vi.fn();

vi.mock('@/lib/actions/projects', () => ({
  generateInviteToken: (...args: unknown[]) => mockGenerateInviteToken(...args),
  getProjectMembers: (...args: unknown[]) => mockGetProjectMembers(...args),
  removeProjectMember: (...args: unknown[]) => mockRemoveProjectMember(...args),
}));

describe('Компонент InviteModal', () => {
  const mockOnClose = vi.fn();
  const projectId = 'proj-123';

  beforeEach(() => {
    vi.clearAllMocks();
    
    // ✅ ПРАВИЛЬНЫЙ СПОСОБ МОКАТЬ CLIPBOARD В VITEST
    vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);

    // По умолчанию — успешная загрузка участников
    mockGetProjectMembers.mockResolvedValue({
      ok: true,
      data: [
        {
          userId: 'u1',
          user: { id: 'u1', name: 'Иван Иванов', email: 'ivan@test.com', image: null },
          role: 'owner',
        },
        {
          userId: 'u2',
          user: { id: 'u2', name: 'Петр Петров', email: 'petr@test.com', image: 'avatar.jpg' },
          role: 'editor',
        },
      ],
    });
  });

  // ✅ Важно: восстанавливаем оригинальные методы после каждого теста
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('корректно рендерит модальное окно и загружает участников', async () => {
    render(<InviteModal onClose={mockOnClose} projectId={projectId} projectTitle="Тестовый проект" />);

    expect(screen.getByText('Тестовый проект')).toBeInTheDocument();
    expect(mockGetProjectMembers).toHaveBeenCalledWith(projectId);

    await waitFor(() => {
      expect(screen.queryByText('Загружаем участников…')).not.toBeInTheDocument();
    });

    expect(screen.getByText('Иван Иванов')).toBeInTheDocument();
    expect(screen.getByText('Петр Петров')).toBeInTheDocument();
  });

  it('закрывается при нажатии Escape', () => {
    render(<InviteModal onClose={mockOnClose} projectId={projectId} />);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it('закрывается при клике на затемненный фон (backdrop)', () => {
    render(<InviteModal onClose={mockOnClose} projectId={projectId} />);

    const backdrop = screen.getByRole('dialog');
    fireEvent.mouseDown(backdrop, { target: backdrop, currentTarget: backdrop });

    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it('успешно генерирует ссылку для приглашения', async () => {
    const user = userEvent.setup();
    mockGenerateInviteToken.mockResolvedValue({ ok: true, data: { token: 'abc-token-999' } });

    render(<InviteModal onClose={mockOnClose} projectId={projectId} />);

    await user.click(screen.getByRole('button', { name: 'Создать ссылку' }));

    await waitFor(() => {
      expect(mockGenerateInviteToken).toHaveBeenCalledWith(projectId, 'editor');
    });

    const linkInput = screen.getByRole('textbox') as HTMLInputElement;
    expect(linkInput.value).toContain('/invite?token=abc-token-999');
    expect(screen.getByRole('button', { name: 'Копировать' })).toBeInTheDocument();
  });

  it('показывает ошибку при неудачной генерации ссылки', async () => {
    const user = userEvent.setup();
    mockGenerateInviteToken.mockResolvedValue({ ok: false, error: 'Ошибка генерации' });

    render(<InviteModal onClose={mockOnClose} projectId={projectId} />);

    await user.click(screen.getByRole('button', { name: 'Создать ссылку' }));

    await waitFor(() => {
      expect(screen.getByText('Ошибка генерации')).toBeInTheDocument();
    });
  });

  it('очищает ссылку при смене роли в селекте', async () => {
    const user = userEvent.setup();
    mockGenerateInviteToken.mockResolvedValue({ ok: true, data: { token: 'token-1' } });

    render(<InviteModal onClose={mockOnClose} projectId={projectId} />);

    await user.click(screen.getByRole('button', { name: 'Создать ссылку' }));
    await waitFor(() => {
      expect(screen.getByRole('textbox')).toBeInTheDocument();
    });

    const select = screen.getByRole('combobox', { name: /роль по ссылке/i });
    await user.selectOptions(select, 'viewer');

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  // ✅ ИСПРАВЛЕННЫЙ ТЕСТ: используем waitFor с увеличенным таймаутом вместо FakeTimers
  it('копирует ссылку в буфер обмена и меняет текст кнопки', async () => {
    const user = userEvent.setup();
    mockGenerateInviteToken.mockResolvedValue({ ok: true, data: { token: 'token-1' } });

    render(<InviteModal onClose={mockOnClose} projectId={projectId} />);

    await user.click(screen.getByRole('button', { name: 'Создать ссылку' }));
    await waitFor(() => {
      expect(screen.getByRole('textbox')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Копировать' }));

    // Проверяем, что вызван clipboard и текст изменился
    expect(navigator.clipboard.writeText).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Скопировано' })).toBeInTheDocument();

    // Ждем, пока реальный setTimeout в компоненте (2000мс) завершится.
    // Увеличиваем таймаут waitFor до 2500мс, чтобы дать ему время сработать.
    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: 'Копировать' })).toBeInTheDocument();
      },
      { timeout: 2500 }
    );
  });

  it('успешно удаляет участника (не владельца)', async () => {
    const user = userEvent.setup();
    mockRemoveProjectMember.mockResolvedValue({ ok: true });

    render(<InviteModal onClose={mockOnClose} projectId={projectId} />);

    await waitFor(() => {
      expect(screen.getByText('Петр Петров')).toBeInTheDocument();
    });

    const removeBtn = screen.getByRole('button', { name: 'Удалить Петр Петров' });
    await user.click(removeBtn);

    await waitFor(() => {
      expect(mockRemoveProjectMember).toHaveBeenCalledWith(projectId, 'u2');
    });

    expect(screen.queryByText('Петр Петров')).not.toBeInTheDocument();
    expect(screen.getByText('Иван Иванов')).toBeInTheDocument();
  });

  it('показывает ошибку при неудачном удалении участника', async () => {
    const user = userEvent.setup();
    mockRemoveProjectMember.mockResolvedValue({ ok: false, error: 'Нет прав на удаление' });

    render(<InviteModal onClose={mockOnClose} projectId={projectId} />);

    await waitFor(() => {
      expect(screen.getByText('Петр Петров')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Удалить Петр Петров' }));

    await waitFor(() => {
      expect(screen.getByText('Нет прав на удаление')).toBeInTheDocument();
    });

    expect(screen.getByText('Петр Петров')).toBeInTheDocument();
  });

  it('не рендерит кнопку удаления для владельца', async () => {
    render(<InviteModal onClose={mockOnClose} projectId={projectId} />);

    await waitFor(() => {
      expect(screen.getByText('Иван Иванов')).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: 'Удалить Иван Иванов' })).not.toBeInTheDocument();
  });

  it('показывает состояние "Здесь пока никого нет", если список участников пуст', async () => {
    mockGetProjectMembers.mockResolvedValue({ ok: true, data: [] });

    render(<InviteModal onClose={mockOnClose} projectId={projectId} />);

    await waitFor(() => {
      expect(screen.queryByText('Загружаем участников…')).not.toBeInTheDocument();
    });

    expect(screen.getByText(/Здесь пока никого нет, поделитесь/i)).toBeInTheDocument();
  });
});