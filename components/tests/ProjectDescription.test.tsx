import { render, fireEvent, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ProjectDescription from '../ProjectDescription';

describe('Компонент ProjectDescription', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  it('рендерит заголовок и по умолчанию свернут', () => {
    render(<ProjectDescription />);
    
    expect(screen.getByText('Описание')).toBeInTheDocument();
    expect(screen.queryByText('Описание пока не добавлено')).not.toBeInTheDocument();
  });

  it('разворачивает и сворачивает содержимое при клике на заголовок или шеврон', () => {
    render(<ProjectDescription />);
    
    fireEvent.click(screen.getByText('Описание'));
    expect(screen.getByText('Описание пока не добавлено')).toBeInTheDocument();
    
    const collapseButton = screen.getByLabelText('Свернуть');
    fireEvent.click(collapseButton);
    expect(screen.queryByText('Описание пока не добавлено')).not.toBeInTheDocument();
  });

  it('корректно отображает initialDescription при разворачивании', () => {
    render(<ProjectDescription initialDescription="Это тестовый проект" />);
    
    fireEvent.click(screen.getByText('Описание'));
    expect(screen.getByText('Это тестовый проект')).toBeInTheDocument();
  });

  it('переходит в режим редактирования при клике на иконку карандаша', () => {
    render(<ProjectDescription initialDescription="Старое описание" />);
    
    fireEvent.click(screen.getByText('Описание'));
    
    const editButton = screen.getByLabelText('Редактировать описание');
    fireEvent.click(editButton);
    
    const textarea = screen.getByRole('textbox');
    expect(textarea).toBeInTheDocument();
    expect(textarea).toHaveValue('Старое описание');
    
    expect(screen.getByText('Отмена')).toBeInTheDocument();
    expect(screen.getByText('Сохранить')).toBeInTheDocument();
  });

  it('отменяет редактирование и сбрасывает изменения в textarea', () => {
    render(<ProjectDescription initialDescription="Старое описание" />);
    
    fireEvent.click(screen.getByText('Описание'));
    fireEvent.click(screen.getByLabelText('Редактировать описание'));
    
    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: 'Новое описание' } });
    
    fireEvent.click(screen.getByText('Отмена'));
    
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByText('Старое описание')).toBeInTheDocument();
  });

  it('сохраняет новое описание и вызывает onSave', () => {
    const onSave = vi.fn(async () => undefined);
    render(<ProjectDescription initialDescription="Старое описание" onSave={onSave} />);
    
    fireEvent.click(screen.getByText('Описание'));
    fireEvent.click(screen.getByLabelText('Редактировать описание'));
    
    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: 'Совершенно новое описание' } });
    
    fireEvent.click(screen.getByText('Сохранить'));
    
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByText('Совершенно новое описание')).toBeInTheDocument();
    
    expect(onSave).toHaveBeenCalledWith('Совершенно новое описание');
  });

  it('откатывает описание и показывает ошибку, если сохранение не удалось', async () => {
    const onSave = vi.fn(async () => 'Ошибка сохранения');
    render(<ProjectDescription initialDescription="Старое описание" onSave={onSave} />);

    fireEvent.click(screen.getByText('Описание'));
    fireEvent.click(screen.getByLabelText('Редактировать описание'));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Новое' } });
    fireEvent.click(screen.getByText('Сохранить'));

    expect(await screen.findByText('Ошибка сохранения')).toBeInTheDocument();
    expect(screen.getByText('Старое описание')).toBeInTheDocument();
  });

  it('не показывает кнопку редактирования, когда панель свернута', () => {
    render(<ProjectDescription initialDescription="Тест" />);
    
    expect(screen.queryByLabelText('Редактировать описание')).not.toBeInTheDocument();
    
    fireEvent.click(screen.getByText('Описание'));
    expect(screen.getByLabelText('Редактировать описание')).toBeInTheDocument();
  });
});