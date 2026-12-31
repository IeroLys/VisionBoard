import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ProfileAvatar from '../ProfileAvatar';

const mockRefresh = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: mockRefresh,
  }),
}));

const mockUpdateUserAvatar = vi.fn();
const mockRemoveUserAvatar = vi.fn();
vi.mock('@/lib/actions/profile', () => ({
  updateUserAvatar: (...args: unknown[]) => mockUpdateUserAvatar(...args),
  removeUserAvatar: (...args: unknown[]) => mockRemoveUserAvatar(...args),
}));

vi.mock('lucide-react', () => ({
  Camera: ({ size }: { size: number }) => <div data-testid="camera-icon" style={{ width: size }} />,
  Trash2: ({ size }: { size: number }) => <div data-testid="trash-icon" style={{ width: size }} />,
  User: ({ size }: { size: number }) => <div data-testid="user-icon" style={{ width: size }} />,
}));

const mockToDataURL = vi.fn().mockReturnValue('data:image/webp;base64,mockdata');
const mockDrawImage = vi.fn();
const mockGetContext = vi.fn().mockReturnValue({
  drawImage: mockDrawImage,
});

vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(mockGetContext);
vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(mockToDataURL);

const mockBitmap = {
  width: 1000,
  height: 800,
  close: vi.fn(),
};

vi.spyOn(globalThis, 'createImageBitmap').mockResolvedValue(mockBitmap as unknown as ImageBitmap);

function createMockFile(type: string, size: number): File {
  const blob = new Blob([new ArrayBuffer(size)], { type });
  return new File([blob], 'avatar.png', { type, lastModified: Date.now() });
}

describe('Компонент ProfileAvatar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockToDataURL.mockReturnValue('data:image/webp;base64,mockdata');
  });

  describe('Рендеринг изображения', () => {
    it('отображает изображение, если initialImage передан', () => {
      render(
        <ProfileAvatar
          initialImage="data:image/png;base64,test"
          userName="Иван Иванов"
          size={100}
        />
      );
      const img = screen.getByRole('img');
      expect(img).toBeInTheDocument();
      expect(img).toHaveAttribute('src', 'data:image/png;base64,test');
      expect(img).toHaveAttribute('alt', 'Иван Иванов');
    });

    it('отображает инициалы, если image не передан', () => {
      render(
        <ProfileAvatar
          initialImage={null}
          userName="Иван Иванов"
          size={100}
        />
      );
      expect(screen.getByText('ИИ')).toBeInTheDocument();
    });

    it('отображает одну букву, если имя состоит из одного слова', () => {
      render(
        <ProfileAvatar
          initialImage={null}
          userName="Иван"
          size={100}
        />
      );
      expect(screen.getByText('И')).toBeInTheDocument();
    });

    it('отображает иконку User, если инициалы пустые', () => {
      render(
        <ProfileAvatar
          initialImage={null}
          userName=""
          size={100}
        />
      );
      expect(screen.getByTestId('user-icon')).toBeInTheDocument();
    });

    it('берёт первые буквы каждого слова для инициалов', () => {
      render(
        <ProfileAvatar
          initialImage={null}
          userName="Александр Сергеевич Пушкин"
          size={100}
        />
      );
      expect(screen.getByText('АС')).toBeInTheDocument();
    });

    it('применяет правильный размер', () => {
      const { container } = render(
        <ProfileAvatar
          initialImage={null}
          userName="Иван"
          size={150}
        />
      );
      const avatarDiv = container.querySelector('[style*="width: 150px"]');
      expect(avatarDiv).toBeInTheDocument();
      expect(avatarDiv).toHaveStyle({ width: '150px', height: '150px' });
    });

    it('применяет круглую форму по умолчанию', () => {
      const { container } = render(
        <ProfileAvatar
          initialImage={null}
          userName="Иван"
          shape="circle"
        />
      );
      const avatarDiv = container.querySelector('[style*="width: 96px"]');
      expect(avatarDiv).toHaveClass('rounded-full');
    });

    it('применяет квадратную форму, если shape="square"', () => {
      const { container } = render(
        <ProfileAvatar
          initialImage={null}
          userName="Иван"
          shape="square"
        />
      );
      const avatarDiv = container.querySelector('[style*="width: 96px"]');
      expect(avatarDiv).toHaveClass('rounded-[20px]');
    });

    it('применяет переданный className', () => {
      const { container } = render(
        <ProfileAvatar
          initialImage={null}
          userName="Иван"
          className="custom-class"
        />
      );
      const wrapper = container.querySelector('.flex.flex-col');
      expect(wrapper).toHaveClass('custom-class');
    });
  });

  describe('Режим редактирования', () => {
    it('показывает кнопки загрузки и удаления, если editable=true', () => {
      render(
        <ProfileAvatar
          initialImage="data:image/png;base64,test"
          userName="Иван"
          editable={true}
        />
      );
      expect(screen.getByRole('button', { name: 'Загрузить фото' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Удалить фото' })).toBeInTheDocument();
    });

    it('скрывает кнопки, если editable=false', () => {
      render(
        <ProfileAvatar
          initialImage="data:image/png;base64,test"
          userName="Иван"
          editable={false}
        />
      );
      expect(screen.queryByRole('button', { name: 'Загрузить фото' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Удалить фото' })).not.toBeInTheDocument();
    });

    it('показывает только кнопку загрузки, если image не задан', () => {
      render(
        <ProfileAvatar
          initialImage={null}
          userName="Иван"
          editable={true}
        />
      );
      expect(screen.getByRole('button', { name: 'Загрузить фото' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Удалить фото' })).not.toBeInTheDocument();
    });
  });

  describe('Загрузка файла', () => {
    it('открывает file input при клике на кнопку загрузки', () => {
      const { container } = render(
        <ProfileAvatar
          initialImage={null}
          userName="Иван"
        />
      );
      const fileInput = container.querySelector('input[type="file"]');
      expect(fileInput).toBeInTheDocument();
    });

    it('показывает ошибку при неподдерживаемом типе файла', async () => {
      const { container } = render(
        <ProfileAvatar
          initialImage={null}
          userName="Иван"
        />
      );
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      
      await act(async () => {
        fireEvent.change(fileInput, {
          target: {
            files: [createMockFile('image/gif', 1000)],
          },
        });
      });

      expect(screen.getByText('Поддерживаются PNG, JPEG, WebP')).toBeInTheDocument();
      expect(mockUpdateUserAvatar).not.toHaveBeenCalled();
    });

    it('показывает ошибку при слишком большом файле', async () => {
      const { container } = render(
        <ProfileAvatar
          initialImage={null}
          userName="Иван"
        />
      );
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      
      await act(async () => {
        fireEvent.change(fileInput, {
          target: {
            files: [createMockFile('image/png', 11 * 1024 * 1024)],
          },
        });
      });

      expect(screen.getByText('Файл слишком большой (макс. 10 МБ)')).toBeInTheDocument();
      expect(mockUpdateUserAvatar).not.toHaveBeenCalled();
    });

    it('успешно загружает файл и обновляет изображение', async () => {
      mockUpdateUserAvatar.mockResolvedValue({
        ok: true,
        data: { image: 'data:image/webp;base64,newdata' },
      });

      const { container } = render(
        <ProfileAvatar
          initialImage={null}
          userName="Иван"
        />
      );
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      
      await act(async () => {
        fireEvent.change(fileInput, {
          target: {
            files: [createMockFile('image/png', 1000)],
          },
        });
      });

      await waitFor(() => {
        expect(mockUpdateUserAvatar).toHaveBeenCalledWith('data:image/webp;base64,mockdata');
      });

      expect(mockRefresh).toHaveBeenCalled();
      expect(screen.queryByText('Загрузка...')).not.toBeInTheDocument();
    });

    it('показывает ошибку при ошибке сервера', async () => {
      mockUpdateUserAvatar.mockResolvedValue({
        ok: false,
        error: 'Ошибка сервера',
      });

      const { container } = render(
        <ProfileAvatar
          initialImage={null}
          userName="Иван"
        />
      );
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      
      await act(async () => {
        fireEvent.change(fileInput, {
          target: {
            files: [createMockFile('image/png', 1000)],
          },
        });
      });

      await waitFor(() => {
        expect(screen.getByText('Ошибка сервера')).toBeInTheDocument();
      });
    });

    it('показывает ошибку при исключении в обработке', async () => {
      vi.mocked(globalThis.createImageBitmap).mockRejectedValueOnce(new Error('Bitmap error'));

      const { container } = render(
        <ProfileAvatar
          initialImage={null}
          userName="Иван"
        />
      );
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      
      await act(async () => {
        fireEvent.change(fileInput, {
          target: {
            files: [createMockFile('image/png', 1000)],
          },
        });
      });

      await waitFor(() => {
        expect(screen.getByText('Не удалось обработать изображение')).toBeInTheDocument();
      });
    });

    it('показывает ошибку, если сжатое изображение слишком большое', async () => {
      mockToDataURL.mockReturnValue('data:image/webp;base64,' + 'A'.repeat(2 * 1024 * 1024));

      const { container } = render(
        <ProfileAvatar
          initialImage={null}
          userName="Иван"
        />
      );
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      
      await act(async () => {
        fireEvent.change(fileInput, {
          target: {
            files: [createMockFile('image/png', 1000)],
          },
        });
      });

      await waitFor(() => {
        expect(screen.getByText('Изображение слишком большое после сжатия')).toBeInTheDocument();
      });
    });

    it('показывает индикатор загрузки во время обработки', async () => {
      mockUpdateUserAvatar.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({ ok: true, data: { image: 'data:image/webp;base64,new' } }), 100))
      );

      const { container } = render(
        <ProfileAvatar
          initialImage={null}
          userName="Иван"
        />
      );
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      
      await act(async () => {
        fireEvent.change(fileInput, {
          target: {
            files: [createMockFile('image/png', 1000)],
          },
        });
      });

      expect(screen.getByText('Загрузка...')).toBeInTheDocument();

      await waitFor(() => {
        expect(screen.queryByText('Загрузка...')).not.toBeInTheDocument();
      });
    });

    it('дизейблит кнопки во время загрузки', async () => {
      mockUpdateUserAvatar.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({ ok: true, data: { image: 'data:image/webp;base64,new' } }), 100))
      );

      const { container } = render(
        <ProfileAvatar
          initialImage="data:image/png;base64,test"
          userName="Иван"
        />
      );
      const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
      
      await act(async () => {
        fireEvent.change(fileInput, {
          target: {
            files: [createMockFile('image/png', 1000)],
          },
        });
      });

      const uploadButton = screen.getByRole('button', { name: 'Загрузить фото' });
      const deleteButton = screen.getByRole('button', { name: 'Удалить фото' });
      
      expect(uploadButton).toBeDisabled();
      expect(deleteButton).toBeDisabled();

      await waitFor(() => {
        expect(uploadButton).not.toBeDisabled();
      });
    });
  });

  describe('Удаление изображения', () => {
    it('успешно удаляет изображение', async () => {
      mockRemoveUserAvatar.mockResolvedValue({ ok: true });

      render(
        <ProfileAvatar
          initialImage="data:image/png;base64,test"
          userName="Иван Иванов"
        />
      );

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Удалить фото' }));
      });

      await waitFor(() => {
        expect(mockRemoveUserAvatar).toHaveBeenCalled();
      });

      expect(mockRefresh).toHaveBeenCalled();
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
      expect(screen.getByText('ИИ')).toBeInTheDocument();
    });

    it('показывает ошибку при ошибке удаления', async () => {
      mockRemoveUserAvatar.mockResolvedValue({
        ok: false,
        error: 'Ошибка удаления',
      });

      render(
        <ProfileAvatar
          initialImage="data:image/png;base64,test"
          userName="Иван"
        />
      );

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Удалить фото' }));
      });

      await waitFor(() => {
        expect(screen.getByText('Ошибка удаления')).toBeInTheDocument();
      });
    });

    it('показывает индикатор загрузки при удалении', async () => {
      mockRemoveUserAvatar.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({ ok: true }), 100))
      );

      render(
        <ProfileAvatar
          initialImage="data:image/png;base64,test"
          userName="Иван"
        />
      );

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Удалить фото' }));
      });

      expect(screen.getByText('Загрузка...')).toBeInTheDocument();

      await waitFor(() => {
        expect(screen.queryByText('Загрузка...')).not.toBeInTheDocument();
      });
    });
  });
});