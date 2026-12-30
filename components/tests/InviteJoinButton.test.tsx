import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import InviteJoinButton from '../InviteJoinButton';

const mockJoinProjectByToken = vi.fn();
vi.mock('@/lib/actions/projects', () => ({
  joinProjectByToken: (...args: unknown[]) => mockJoinProjectByToken(...args),
}));

describe('Компонент InviteJoinButton', () => {
  const testToken = 'my-secret-token-123';

  const originalLocation = window.location;

  beforeAll(() => {
    Object.defineProperty(window, 'location', {
      writable: true,
      value: { href: '' },
    });
  });

  afterAll(() => {
    Object.defineProperty(window, 'location', {
      writable: true,
      value: originalLocation,
    });
  });

  beforeEach(() => {
    vi.clearAllMocks();
    window.location.href = ''; 
  });

  it('корректно рендерит кнопку в начальном состоянии', () => {
    render(<InviteJoinButton token={testToken} />);

    const button = screen.getByRole('button', { name: 'Присоединиться' });
    expect(button).toBeInTheDocument();
    expect(button).not.toBeDisabled();
    expect(screen.queryByText(/Ошибка/)).not.toBeInTheDocument();
  });

  it('успешно присоединяется и перенаправляет на страницу проекта', async () => {
    const user = userEvent.setup();
    mockJoinProjectByToken.mockResolvedValue({ ok: true, data: 'project-abc-999' });

    render(<InviteJoinButton token={testToken} />);

    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));

    await waitFor(() => {
      expect(mockJoinProjectByToken).toHaveBeenCalledWith(testToken);
    });

    expect(window.location.href).toBe('/project/project-abc-999');
    
    expect(screen.getByRole('button', { name: 'Присоединиться' })).not.toBeDisabled();
  });

  it('показывает ошибку от сервера, если result.ok === false', async () => {
    const user = userEvent.setup();
    mockJoinProjectByToken.mockResolvedValue({ 
      ok: false, 
      error: 'Токен истек или недействителен' 
    });

    render(<InviteJoinButton token={testToken} />);

    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));

    await waitFor(() => {
      expect(screen.getByText('Токен истек или недействителен')).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: 'Присоединиться' })).not.toBeDisabled();
  });

  it('показывает fallback-ошибку, если result.ok === true, но data отсутствует', async () => {
    const user = userEvent.setup();
    mockJoinProjectByToken.mockResolvedValue({ ok: true }); 

    render(<InviteJoinButton token={testToken} />);

    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));

    await waitFor(() => {
      expect(screen.getByText('Не удалось присоединиться')).toBeInTheDocument();
    });
  });

  it('показывает общую ошибку при сетевом сбое (блок catch)', async () => {
    const user = userEvent.setup();
    mockJoinProjectByToken.mockRejectedValue(new Error('Network Error'));

    render(<InviteJoinButton token={testToken} />);

    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));

    await waitFor(() => {
      expect(screen.getByText('Ошибка при присоединении')).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: 'Присоединиться' })).not.toBeDisabled();
  });

  it('блокирует кнопку и меняет текст во время выполнения запроса', async () => {
    const user = userEvent.setup();
    
    let resolveRequest: (value: unknown) => void;
    mockJoinProjectByToken.mockImplementation(
      () => new Promise((resolve) => { resolveRequest = resolve; })
    );

    render(<InviteJoinButton token={testToken} />);

    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));

    const button = screen.getByRole('button', { name: 'Присоединение...' });
    expect(button).toBeDisabled();
    expect(screen.queryByText(/Ошибка/)).not.toBeInTheDocument();

    resolveRequest!({ ok: true, data: 'proj-1' });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Присоединиться' })).not.toBeDisabled();
    });
  });

  it('очищает предыдущую ошибку при повторной попытке', async () => {
    const user = userEvent.setup();
    
    mockJoinProjectByToken.mockResolvedValueOnce({ ok: false, error: 'Ошибка 1' });
    render(<InviteJoinButton token={testToken} />);
    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));
    
    await waitFor(() => {
      expect(screen.getByText('Ошибка 1')).toBeInTheDocument();
    });

    mockJoinProjectByToken.mockResolvedValueOnce({ ok: true, data: 'proj-2' });
    await user.click(screen.getByRole('button', { name: 'Присоединиться' }));

    await waitFor(() => {
      expect(screen.queryByText('Ошибка 1')).not.toBeInTheDocument();
      expect(window.location.href).toBe('/project/proj-2');
    });
  });
});