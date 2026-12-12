import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import InviteAuthForm from '../InviteAuthForm';

// 1. Мокаем next/navigation
const mockPush = vi.fn();
const mockRefresh = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: mockRefresh,
  }),
}));

// 2. Мокаем authClient
const mockSignInEmail = vi.fn();
vi.mock('@/lib/auth-client', () => ({
  authClient: {
    signIn: {
      email: (...args: unknown[]) => mockSignInEmail(...args),
    },
  },
}));

describe('Компонент InviteAuthForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // По умолчанию — успешный вход
    mockSignInEmail.mockResolvedValue({ error: null });
  });

  it('корректно рендерит все элементы формы', () => {
    render(<InviteAuthForm />);

    expect(screen.getByText('Введите email:')).toBeInTheDocument();
    expect(screen.getByText('Введите пароль:')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Присоединиться' })).toBeInTheDocument();
    
    // Изначально нет ошибок
    expect(screen.queryByText(/Пожалуйста, заполните/)).not.toBeInTheDocument();
  });

  it('показывает ошибку при отправке пустой формы', async () => {
    const user = userEvent.setup();
    render(<InviteAuthForm />);

    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));

    expect(screen.getByText('Пожалуйста, заполните все поля')).toBeInTheDocument();
    // authClient не должен вызываться
    expect(mockSignInEmail).not.toHaveBeenCalled();
  });

  it('очищает ошибку при вводе текста в поля', async () => {
    const user = userEvent.setup();
    render(<InviteAuthForm />);

    // Сначала вызываем ошибку
    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));
    expect(screen.getByText('Пожалуйста, заполните все поля')).toBeInTheDocument();

    // Вводим email — ошибка должна исчезнуть
    await user.type(screen.getByLabelText('Введите email:'), 'test@example.com');
    expect(screen.queryByText('Пожалуйста, заполните все поля')).not.toBeInTheDocument();
  });

  it('успешно входит и перенаправляет на главную (без inviteToken)', async () => {
    const user = userEvent.setup();
    render(<InviteAuthForm />);

    await user.type(screen.getByLabelText('Введите email:'), 'test@example.com');
    await user.type(screen.getByLabelText('Введите пароль:'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));

    await waitFor(() => {
      expect(mockSignInEmail).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      });
    });

    expect(mockPush).toHaveBeenCalledWith('/');
    expect(mockRefresh).toHaveBeenCalled();
  });

  it('успешно входит и перенаправляет на /invite с токеном', async () => {
    const user = userEvent.setup();
    render(<InviteAuthForm inviteToken="abc-123" />);

    await user.type(screen.getByLabelText('Введите email:'), 'user@test.com');
    await user.type(screen.getByLabelText('Введите пароль:'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));

    await waitFor(() => {
      expect(mockSignInEmail).toHaveBeenCalled();
    });

    expect(mockPush).toHaveBeenCalledWith('/invite?token=abc-123');
    expect(mockRefresh).toHaveBeenCalled();
  });

  it('кодирует специальные символы в inviteToken', async () => {
    const user = userEvent.setup();
    render(<InviteAuthForm inviteToken="token with spaces&special=chars" />);

    await user.type(screen.getByLabelText('Введите email:'), 'user@test.com');
    await user.type(screen.getByLabelText('Введите пароль:'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith(
        '/invite?token=token%20with%20spaces%26special%3Dchars'
      );
    });
  });

  it('показывает ошибку авторизации от authClient', async () => {
    const user = userEvent.setup();
    mockSignInEmail.mockResolvedValue({
      error: { message: 'Неверный email или пароль' },
    });

    render(<InviteAuthForm />);

    await user.type(screen.getByLabelText('Введите email:'), 'wrong@test.com');
    await user.type(screen.getByLabelText('Введите пароль:'), 'wrongpass');
    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));

    await waitFor(() => {
      expect(screen.getByText('Неверный email или пароль')).toBeInTheDocument();
    });

    // Редиректа не должно быть
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('использует fallback-сообщение, если error.message отсутствует', async () => {
    const user = userEvent.setup();
    mockSignInEmail.mockResolvedValue({
      error: { code: 'UNKNOWN' }, // нет message
    });

    render(<InviteAuthForm />);

    await user.type(screen.getByLabelText('Введите email:'), 'test@test.com');
    await user.type(screen.getByLabelText('Введите пароль:'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));

    await waitFor(() => {
      expect(screen.getByText('Неверный email или пароль')).toBeInTheDocument();
    });
  });

  it('показывает общее сообщение при сетевой ошибке (throw)', async () => {
    const user = userEvent.setup();
    mockSignInEmail.mockRejectedValue(new Error('Network error'));

    render(<InviteAuthForm />);

    await user.type(screen.getByLabelText('Введите email:'), 'test@test.com');
    await user.type(screen.getByLabelText('Введите пароль:'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));

    await waitFor(() => {
      expect(screen.getByText('Произошла ошибка при входе')).toBeInTheDocument();
    });
  });

    it('переключает видимость пароля при клике на иконку глаза', async () => {
    const user = userEvent.setup();
    render(<InviteAuthForm />);

    const passwordInput = screen.getByLabelText('Введите пароль:') as HTMLInputElement;
    
    expect(passwordInput.type).toBe('password');

    await user.click(screen.getByRole('button', { name: 'Показать пароль' }));
    expect(passwordInput.type).toBe('text');

    await user.click(screen.getByRole('button', { name: 'Скрыть пароль' }));
    expect(passwordInput.type).toBe('password');
  });

  it('блокирует кнопку и показывает "Вход..." во время отправки', async () => {
    const user = userEvent.setup();
    
    // Имитируем медленный ответ сервера
    let resolveSignIn: (value: { error: null }) => void;
    mockSignInEmail.mockImplementation(
      () => new Promise((resolve) => { resolveSignIn = resolve; })
    );

    render(<InviteAuthForm />);

    await user.type(screen.getByLabelText('Введите email:'), 'test@test.com');
    await user.type(screen.getByLabelText('Введите пароль:'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));

    // Кнопка должна быть заблокирована и показать "Вход..."
    await waitFor(() => {
      const button = screen.getByRole('button', { name: 'Вход...' });
      expect(button).toBeDisabled();
    });

    // Завершаем "запрос"
    resolveSignIn!({ error: null });

    // После завершения кнопка снова активна
    await waitFor(() => {
      const button = screen.getByRole('button', { name: 'Присоединиться' });
      expect(button).not.toBeDisabled();
    });
  });

  it('сбрасывает pending даже при ошибке (finally блок)', async () => {
    const user = userEvent.setup();
    mockSignInEmail.mockRejectedValue(new Error('Network error'));

    render(<InviteAuthForm />);

    await user.type(screen.getByLabelText('Введите email:'), 'test@test.com');
    await user.type(screen.getByLabelText('Введите пароль:'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));

    // После ошибки кнопка должна снова быть активной
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Присоединиться' })).not.toBeDisabled();
    });
  });
});