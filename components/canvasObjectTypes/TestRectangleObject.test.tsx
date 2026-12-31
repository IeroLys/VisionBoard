import { render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import TestRectangleObject from './TestRectangleObject'; 
import type { ShapeObjectType } from './types'; 

describe('Компонент TestRectangleObject', () => {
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
    
    expect(rectDiv).toHaveStyle({
      width: '100%',
      height: '100%',
      background: 'red',
      pointerEvents: 'none',
      userSelect: 'none',
    });
    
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

    expect(rectDiv.style.transform).not.toContain('rotate');
  });

  it('корректно обрабатывает rotation равный 0', () => {
    const objWithZeroRotation: ShapeObjectType = {
      ...mockRectObj,
      rotation: 0,
    };

    const { container } = render(<TestRectangleObject obj={objWithZeroRotation} />);
    const rectDiv = container.firstChild as HTMLElement;

    expect(rectDiv.style.transform).toContain('rotate(0deg)');
  });
});