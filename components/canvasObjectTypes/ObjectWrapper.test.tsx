import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ObjectWrapper, { type ObjectActions } from './ObjectWrapper'; // Укажите правильный путь
import type { CanvasObject } from './types'; // Укажите правильный путь

// 1. Мокаем дочерние компоненты, чтобы тестировать только логику обёртки и SVG
vi.mock('./ImageObject', () => ({
  default: () => <div data-testid="mock-image-object">Image Rendered</div>,
}));

vi.mock('./TextObject', () => ({
  default: () => <div data-testid="mock-text-object">Text Rendered</div>,
}));

describe('Компонент ObjectWrapper', () => {
  const mockActions: ObjectActions = {
    start: vi.fn(),
    remove: vi.fn(),
    edit: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const baseShapeObj: CanvasObject = {
    id: 'obj-1',
    type: 'testRectangle',
    x: 50,
    y: 100,
    width: 200,
    height: 150,
    color: '#ff0000',
    rotation: 45,
  };

  const textObj: CanvasObject = {
    id: 'obj-2',
    type: 'text',
    x: 10,
    y: 20,
    text: 'Привет',
    fontSize: 16,
    bold: false,
    italic: false,
    underline: false,
    rotation: 0,
  };

  it('корректно рендерит SVG-фигуру (прямоугольник) с правильными стилями и цветом', () => {
    const { container } = render(
      <ObjectWrapper obj={baseShapeObj} isSelected={false} actions={mockActions} />
    );

    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper).toHaveStyle({
      position: 'absolute',
      left: '50px',
      top: '100px',
      width: '200px',
      height: '150px',
      transform: 'rotate(45deg)',
      cursor: 'grab',
    });

    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('fill', '#ff0000');
    expect(container.querySelector('rect')).toBeInTheDocument();
  });

  it('корректно рендерит круг (testCircle) и треугольник (testTriangle)', () => {
    const circleObj: CanvasObject = { ...baseShapeObj, type: 'testCircle', color: 'blue' };
    const { container: circleContainer } = render(
      <ObjectWrapper obj={circleObj} isSelected={false} actions={mockActions} />
    );
    expect(circleContainer.querySelector('ellipse')).toBeInTheDocument();
    expect(circleContainer.querySelector('svg')).toHaveAttribute('fill', 'blue');

    const triangleObj: CanvasObject = { ...baseShapeObj, type: 'testTriangle', color: undefined };
    const { container: triangleContainer } = render(
      <ObjectWrapper obj={triangleObj} isSelected={false} actions={mockActions} />
    );
    expect(triangleContainer.querySelector('polygon')).toBeInTheDocument();
    // Проверка fallback цвета по умолчанию
    expect(triangleContainer.querySelector('svg')).toHaveAttribute('fill', '#6B78E5');
  });

  it('делегирование рендеринга: использует ImageObject и TextObject', () => {
    const imageObj: CanvasObject = { ...baseShapeObj, type: 'image', url: 'test.jpg' };
    const { container: imgContainer } = render(
      <ObjectWrapper obj={imageObj} isSelected={false} actions={mockActions} />
    );
    expect(imgContainer.querySelector('[data-testid="mock-image-object"]')).toBeInTheDocument();

    const { container: textContainer } = render(
      <ObjectWrapper obj={textObj} isSelected={false} actions={mockActions} />
    );
    expect(textContainer.querySelector('[data-testid="mock-text-object"]')).toBeInTheDocument();
    
    // Текст должен иметь width/height: max-content
    const textWrapper = textContainer.firstChild as HTMLElement;
    expect(textWrapper).toHaveStyle({ width: 'max-content', height: 'max-content' });
  });

  it('НЕ отображает хэндлы управления и рамку, если объект не выделен (isSelected=false)', () => {
    render(<ObjectWrapper obj={baseShapeObj} isSelected={false} actions={mockActions} />);
    
    expect(screen.queryByLabelText('Удалить')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Повернуть')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Изменить размер')).not.toBeInTheDocument();
    expect(document.querySelector('.border-dashed')).not.toBeInTheDocument();
  });

  it('отображает хэндлы управления и рамку, если объект выделен (isSelected=true)', () => {
    render(<ObjectWrapper obj={baseShapeObj} isSelected={true} actions={mockActions} />);
    
    expect(screen.getByLabelText('Удалить')).toBeInTheDocument();
    expect(screen.getByLabelText('Повернуть')).toBeInTheDocument();
    expect(screen.getByLabelText('Изменить размер')).toBeInTheDocument();
    expect(document.querySelector('.border-dashed')).toBeInTheDocument();
  });

  it('НЕ отображает хэндл "Изменить размер" для текстовых объектов', () => {
    render(<ObjectWrapper obj={textObj} isSelected={true} actions={mockActions} />);
    
    expect(screen.getByLabelText('Удалить')).toBeInTheDocument();
    expect(screen.getByLabelText('Повернуть')).toBeInTheDocument();
    expect(screen.queryByLabelText('Изменить размер')).not.toBeInTheDocument();
  });

    it('вызывает actions.remove при клике на кнопку удаления', () => {
    render(<ObjectWrapper obj={baseShapeObj} isSelected={true} actions={mockActions} />);
    
    const deleteBtn = screen.getByLabelText('Удалить');
    fireEvent.click(deleteBtn);
    
    // Главное: действие удаления должно быть вызвано с правильным ID
    expect(mockActions.remove).toHaveBeenCalledWith('obj-1');
  });

  it('вызывает actions.start с режимом "move" при нажатии на обёртку (ЛКМ)', () => {
    const { container } = render(<ObjectWrapper obj={baseShapeObj} isSelected={true} actions={mockActions} />);
    
    // container.firstChild - это самый внешний div-обёртка объекта
    const wrapper = container.firstChild as HTMLElement;

    fireEvent.mouseDown(wrapper, { button: 0 }); // 0 = Левая кнопка мыши
    
    expect(mockActions.start).toHaveBeenCalledWith(expect.any(Object), 'obj-1', 'move');
  });

  it('ИГНОРИРУЕТ нажатие средней кнопки мыши (button !== 0) на обёртке', () => {
    render(<ObjectWrapper obj={baseShapeObj} isSelected={true} actions={mockActions} />);
    const wrapper = document.querySelector('div[style*="position: absolute"]');

    fireEvent.mouseDown(wrapper!, { button: 1 }); // 1 = средняя кнопка (колесико)
    expect(mockActions.start).not.toHaveBeenCalled();
  });

  it('вызывает actions.start с режимом "rotate" при нажатии на хэндл поворота', () => {
    render(<ObjectWrapper obj={baseShapeObj} isSelected={true} actions={mockActions} />);
    const rotateBtn = screen.getByLabelText('Повернуть');

    fireEvent.mouseDown(rotateBtn, { button: 0 });
    expect(mockActions.start).toHaveBeenCalledWith(expect.any(Object), 'obj-1', 'rotate');
  });

  it('вызывает actions.start с режимом "resize" при нажатии на хэндл изменения размера', () => {
    render(<ObjectWrapper obj={baseShapeObj} isSelected={true} actions={mockActions} />);
    const resizeBtn = screen.getByLabelText('Изменить размер');

    fireEvent.mouseDown(resizeBtn, { button: 0 });
    expect(mockActions.start).toHaveBeenCalledWith(expect.any(Object), 'obj-1', 'resize');
  });

  it('вызывает actions.edit при двойном клике на текстовый объект', () => {
    render(<ObjectWrapper obj={textObj} isSelected={true} actions={mockActions} />);
    const textElement = screen.getByTestId('mock-text-object');

    fireEvent.doubleClick(textElement);
    expect(mockActions.edit).toHaveBeenCalledWith('obj-2', expect.any(Object));
  });

  it('НЕ вызывает actions.edit при двойном клике на нетекстовый объект', () => {
    render(<ObjectWrapper obj={baseShapeObj} isSelected={true} actions={mockActions} />);
    const wrapper = document.querySelector('div[style*="position: absolute"]');

    fireEvent.doubleClick(wrapper!);
    expect(mockActions.edit).not.toHaveBeenCalled();
  });
});