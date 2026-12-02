import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import ProjectForm from '../ProjectForm';

// Мокаем зависимости
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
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

describe('Компонент ProjectForm', () => {
  it('корректно рендерится с базовыми пропсами', () => {
    render(
      <ProjectForm 
        id="project-1" 
        title="Тестовый проект" 
        currentRole="owner" 
        memberCount={1} 
      />
    );
    
    expect(screen.getByText('Тестовый проект')).toBeInTheDocument();
    
    expect(screen.getByText(/У вас пока нет холстов/)).toBeInTheDocument();
  });
});