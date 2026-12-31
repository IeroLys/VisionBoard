import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import PageSkeleton from '../page-skeleton';

describe('Компонент PageSkeleton', () => {
  it('рендерит текст "Загрузка..." для скринридеров', () => {
    render(<PageSkeleton />);
    
    expect(screen.getByText('Загрузка...')).toBeInTheDocument();
    expect(screen.getByText('Загрузка...')).toHaveClass('sr-only');
  });

  it('устанавливает aria-busy="true" на корневой элемент', () => {
    render(<PageSkeleton />);
    
    const skeletonContainer = document.querySelector('[aria-busy="true"]');
    expect(skeletonContainer).toBeInTheDocument();
  });

  it('рендерит правильное количество карточек-заглушек по умолчанию (3)', () => {
    const { container } = render(<PageSkeleton />);
    
    const grid = container.querySelector('.grid.grid-cols-1');
    expect(grid).toBeInTheDocument();
    
    expect(grid?.children.length).toBe(3);
  });

  it('рендерит указанное количество карточек-заглушек при передаче пропа cards', () => {
    const { container } = render(<PageSkeleton cards={5} />);
    
    const grid = container.querySelector('.grid.grid-cols-1');
    expect(grid).toBeInTheDocument();
    
    expect(grid?.children.length).toBe(5);
  });

  it('рендерит скелетон заголовка с правильными классами', () => {
  const { container } = render(<PageSkeleton />);
  
  const headerSkeleton = container.querySelector('.h-\\[clamp\\(120px\\,16vh\\,170px\\)\\].bg-overcast-sky');
  expect(headerSkeleton).toBeInTheDocument();
  
  const bars = container.querySelectorAll('.bg-white\\/70.rounded-full');
  expect(bars.length).toBe(2);
});
});