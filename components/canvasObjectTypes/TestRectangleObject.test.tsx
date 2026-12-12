import { render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import TestRectangleObject from './TestRectangleObject'; // Проверьте путь к компоненту
import type { ShapeObjectType } from './types'; // Проверьте путь к типам

describe('Компонент TestRectangleObject', () => {
  // Базовый мок-объект для тестов
  const mockRectObj: ShapeObjectType = {
    id: 'rect-123',
    type: 'testRectangle',
    x: 10,
    y: 20,
    width: 100,
    height: 50,
    color: 'red',
    rotation: 45,
  };

  it('корректно рендерит прямоугольник с заданными стилями', () => {
    const { container } = render(<TestRectangleObject obj={mockRectObj} />);
    const rectDiv = container.firstChild as HTMLElement;

    expect(rectDiv).toBeInTheDocument();
    
    // Проверяем статические и динамические стили
    expect(rectDiv).toHaveStyle({
      width: '100%',
      height: '100%',
      background: 'red',
      pointerEvents: 'none',
      userSelect: 'none',
    });
    
    // Для transform используем toContain, так как это самый надёжный способ в Happy-DOM/JSDOM
    expect(rectDiv.style.transform).toContain('rotate(45deg)');
  });

  it('использует цвет по умолчанию (blue), если color не передан', () => {
    const objWithoutColor: ShapeObjectType = {
      ...mockRectObj,
      color: undefined,
    };

    const { container } = render(<TestRectangleObject obj={objWithoutColor} />);
    const rectDiv = container.firstChild as HTMLElement;

    expect(rectDiv).toHaveStyle({
      background: 'blue',
    });
  });

  it('корректно обрабатывает отсутствие rotation (не добавляет transform)', () => {
    const objWithoutRotation: ShapeObjectType = {
      ...mockRectObj,
      rotation: undefined,
    };

    const { container } = render(<TestRectangleObject obj={objWithoutRotation} />);
    const rectDiv = container.firstChild as HTMLElement;

    // Если rotation undefined, свойство transform не должно содержать 'rotate'
    expect(rectDiv.style.transform).not.toContain('rotate');
  });

  it('корректно обрабатывает rotation равный 0', () => {
    const objWithZeroRotation: ShapeObjectType = {
      ...mockRectObj,
      rotation: 0,
    };

    const { container } = render(<TestRectangleObject obj={objWithZeroRotation} />);
    const rectDiv = container.firstChild as HTMLElement;

    // 0 — это валидное значение, оно должно примениться
    expect(rectDiv.style.transform).toContain('rotate(0deg)');
  });
});