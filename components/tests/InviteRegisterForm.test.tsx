import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import InviteRegisterForm from '../InviteRegisterForm';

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
const mockSignUpEmail = vi.fn();
vi.mock('@/lib/auth-client', () => ({
  authClient: {
    signUp: {
      email: (...args: unknown[]) => mockSignUpEmail(...args),
    },
  },
}));

describe('Компонент InviteRegisterForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSignUpEmail.mockResolvedValue({ error: null });
  });

  it('корректно рендерит все элементы формы', () => {
    render(<InviteRegisterForm />);

    expect(screen.getByLabelText('Введите имя:')).toBeInTheDocument();
    expect(screen.getByLabelText('Введите email:')).toBeInTheDocument();
    expect(screen.getByLabelText('Придумайте пароль:')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Зарегистрироваться' })).toBeInTheDocument();
  });

  it('показывает ошибку при отправке пустой формы', async () => {
    const user = userEvent.setup();
    render(<InviteRegisterForm />);

    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

    expect(screen.getByText('Пожалуйста, заполните все поля')).toBeInTheDocument();
    expect(mockSignUpEmail).not.toHaveBeenCalled();
  });

  it('показывает ошибку, если пароль короче 6 символов', async () => {
    const user = userEvent.setup();
    render(<InviteRegisterForm />);

    await user.type(screen.getByLabelText('Введите имя:'), 'Иван');
    await user.type(screen.getByLabelText('Введите email:'), 'ivan@test.com');
    await user.type(screen.getByLabelText('Придумайте пароль:'), '12345'); // 5 символов

    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

    expect(screen.getByText('Пароль должен содержать минимум 6 символов')).toBeInTheDocument();
    expect(mockSignUpEmail).not.toHaveBeenCalled();
  });

  it('очищает ошибку при вводе текста в поля', async () => {
    const user = userEvent.setup();
    render(<InviteRegisterForm />);

    // Вызываем ошибку
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));
    expect(screen.getByText('Пожалуйста, заполните все поля')).toBeInTheDocument();

    // Начинаем вводить имя — ошибка должна исчезнуть
    await user.type(screen.getByLabelText('Введите имя:'), 'И');
    expect(screen.queryByText('Пожалуйста, заполните все поля')).not.toBeInTheDocument();
  });

  it('успешно регистрирует и перенаправляет на главную (без inviteToken)', async () => {
    const user = userEvent.setup();
    render(<InviteRegisterForm />);

    await user.type(screen.getByLabelText('Введите имя:'), 'Иван');
    await user.type(screen.getByLabelText('Введите email:'), 'ivan@test.com');
    await user.type(screen.getByLabelText('Придумайте пароль:'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

    await waitFor(() => {
      expect(mockSignUpEmail).toHaveBeenCalledWith({
        name: 'Иван',
        email: 'ivan@test.com',
        password: 'password123',
      });
    });

    expect(mockPush).toHaveBeenCalledWith('/');
    expect(mockRefresh).toHaveBeenCalled();
  });

  it('успешно регистрирует и перенаправляет на /invite с токеном', async () => {
    const user = userEvent.setup();
    render(<InviteRegisterForm inviteToken="xyz-789" />);

    await user.type(screen.getByLabelText('Введите имя:'), 'Иван');
    await user.type(screen.getByLabelText('Введите email:'), 'ivan@test.com');
    await user.type(screen.getByLabelText('Придумайте пароль:'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

    await waitFor(() => {
      expect(mockSignUpEmail).toHaveBeenCalled();
    });

    expect(mockPush).toHaveBeenCalledWith('/invite?token=xyz-789');
    expect(mockRefresh).toHaveBeenCalled();
  });

  it('кодирует специальные символы в inviteToken', async () => {
    const user = userEvent.setup();
    render(<InviteRegisterForm inviteToken="token with spaces&special=chars" />);

    await user.type(screen.getByLabelText('Введите имя:'), 'Иван');
    await user.type(screen.getByLabelText('Введите email:'), 'ivan@test.com');
    await user.type(screen.getByLabelText('Придумайте пароль:'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith(
        '/invite?token=token%20with%20spaces%26special%3Dchars'
      );
    });
  });

  it('показывает ошибку авторизации от authClient', async () => {
    const user = userEvent.setup();
    mockSignUpEmail.mockResolvedValue({
      error: { message: 'Этот email уже используется' },
    });

    render(<InviteRegisterForm />);

    await user.type(screen.getByLabelText('Введите имя:'), 'Иван');
    await user.type(screen.getByLabelText('Введите email:'), 'ivan@test.com');
    await user.type(screen.getByLabelText('Придумайте пароль:'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

    await waitFor(() => {
      expect(screen.getByText('Этот email уже используется')).toBeInTheDocument();
    });

    expect(mockPush).not.toHaveBeenCalled();
  });

  it('использует fallback-сообщение, если error.message отсутствует', async () => {
    const user = userEvent.setup();
    mockSignUpEmail.mockResolvedValue({
      error: { code: 'UNKNOWN_ERROR' }, // нет message
    });

    render(<InviteRegisterForm />);

    await user.type(screen.getByLabelText('Введите имя:'), 'Иван');
    await user.type(screen.getByLabelText('Введите email:'), 'ivan@test.com');
    await user.type(screen.getByLabelText('Придумайте пароль:'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

    await waitFor(() => {
      expect(screen.getByText('Ошибка регистрации')).toBeInTheDocument();
    });
  });

  it('показывает общее сообщение при сетевой ошибке (throw)', async () => {
    const user = userEvent.setup();
    mockSignUpEmail.mockRejectedValue(new Error('Network error'));

    render(<InviteRegisterForm />);

    await user.type(screen.getByLabelText('Введите имя:'), 'Иван');
    await user.type(screen.getByLabelText('Введите email:'), 'ivan@test.com');
    await user.type(screen.getByLabelText('Придумайте пароль:'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

    await waitFor(() => {
      expect(screen.getByText('Произошла ошибка при регистрации')).toBeInTheDocument();
    });
  });

  it('переключает видимость пароля при клике на иконку глаза', async () => {
    const user = userEvent.setup();
    render(<InviteRegisterForm />);

    const passwordInput = screen.getByLabelText('Придумайте пароль:') as HTMLInputElement;
    
    expect(passwordInput.type).toBe('password');

    await user.click(screen.getByRole('button', { name: 'Показать пароль' }));
    expect(passwordInput.type).toBe('text');

    await user.click(screen.getByRole('button', { name: 'Скрыть пароль' }));
    expect(passwordInput.type).toBe('password');
  });

  it('блокирует кнопку и показывает "Регистрация..." во время отправки', async () => {
    const user = userEvent.setup();
    
    let resolveSignUp: (value: { error: null }) => void;
    mockSignUpEmail.mockImplementation(
      () => new Promise((resolve) => { resolveSignUp = resolve; })
    );

    render(<InviteRegisterForm />);

    await user.type(screen.getByLabelText('Введите имя:'), 'Иван');
    await user.type(screen.getByLabelText('Введите email:'), 'ivan@test.com');
    await user.type(screen.getByLabelText('Придумайте пароль:'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

    await waitFor(() => {
      const button = screen.getByRole('button', { name: 'Регистрация...' });
      expect(button).toBeDisabled();
    });

    resolveSignUp!({ error: null });

    await waitFor(() => {
      const button = screen.getByRole('button', { name: 'Зарегистрироваться' });
      expect(button).not.toBeDisabled();
    });
  });

  it('сбрасывает pending даже при ошибке (finally блок)', async () => {
    const user = userEvent.setup();
    mockSignUpEmail.mockRejectedValue(new Error('Network error'));

    render(<InviteRegisterForm />);

    await user.type(screen.getByLabelText('Введите имя:'), 'Иван');
    await user.type(screen.getByLabelText('Введите email:'), 'ivan@test.com');
    await user.type(screen.getByLabelText('Придумайте пароль:'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Зарегистрироваться' })).not.toBeDisabled();
    });
  });
});