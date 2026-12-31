import { render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import TestCircleObject from './TestCircleObject'; 
import type { ShapeObjectType } from './types'; 

describe('Компонент TestCircleObject', () => {
  const mockCircleObj: ShapeObjectType = {
    id: 'circle-123',
    type: 'testCircle',
    x: 50,
    y: 50,
    width: 100,
    height: 100,
    color: 'blue', 
  };

  it('корректно рендерит div в виде круга с заданными стилями', () => {
    const { container } = render(<TestCircleObject obj={mockCircleObj} />);
    
    const circleDiv = container.firstChild as HTMLElement;

    expect(circleDiv).toBeInTheDocument();
    
    expect(circleDiv).toHaveStyle({
      width: '100%',
      height: '100%',
      borderRadius: '50%',
      backgroundColor: 'blue', 
    });
  });

  it('использует цвет по умолчанию, если color не передан', () => {
    const objWithoutColor: ShapeObjectType = {
      ...mockCircleObj,
      color: undefined,
    };

    const { container } = render(<TestCircleObject obj={objWithoutColor} />);
    const circleDiv = container.firstChild as HTMLElement;

    expect(circleDiv).toBeInTheDocument();
    expect(circleDiv).toHaveStyle({
      borderRadius: '50%',
    });
  });

  it('корректно применяет rotation, если он передан', () => {
    const rotatedCircle: ShapeObjectType = {
      ...mockCircleObj,
      rotation: 45,
    };

    const { container } = render(<TestCircleObject obj={rotatedCircle} />);
    const circleDiv = container.firstChild as HTMLElement;

    expect(circleDiv).toHaveStyle({
      transform: 'rotate(45deg)',
    });
  });
});