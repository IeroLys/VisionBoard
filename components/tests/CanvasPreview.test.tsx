import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import CanvasPreview from '../CanvasPreview';
import type { CanvasData } from '@/db/schema';

const emptyData: CanvasData = { objects: [], lines: [] };

const linesOnly: CanvasData = {
  objects: [],
  lines: [
    {
      points: [
        { x: 10, y: 10 },
        { x: 100, y: 100 },
        { x: 200, y: 50 },
      ],
      color: '#FF0000',
      size: 3,
    },
  ],
};

const objectsOnly: CanvasData = {
  objects: [
    { id: 'rect-1', type: 'testRectangle', x: 10, y: 10, width: 100, height: 80, color: '#0000FF' },
    { id: 'circle-1', type: 'testCircle', x: 150, y: 10, width: 80, height: 80, color: '#00FF00' },
    { id: 'tri-1', type: 'testTriangle', x: 10, y: 120, width: 100, height: 100, color: '#FF0000' },
  ],
  lines: [],
};

const textObject: CanvasData = {
  objects: [
    {
      id: 'text-1',
      type: 'text',
      x: 10,
      y: 10,
      text: '<b>Привет</b> мир',
      fontSize: 24,
      bold: true,
      italic: false,
      underline: false,
    },
  ],
  lines: [],
};

const commentObject: CanvasData = {
  objects: [
    { id: 'comment-1', type: 'comment', x: 10, y: 10, text: 'Тестовый комментарий' },
  ],
  lines: [],
};

const imageObject: CanvasData = {
  objects: [
    {
      id: 'img-1',
      type: 'image',
      x: 10,
      y: 10,
      width: 200,
      height: 150,
      url: 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA',
    },
  ],
  lines: [],
};

const mixedData: CanvasData = {
  objects: [
    { id: 'rect-1', type: 'testRectangle', x: 0, y: 0, width: 100, height: 100, color: '#6B78E5' },
    { id: 'text-1', type: 'text', x: 120, y: 20, text: 'Hello', fontSize: 20, bold: false, italic: false, underline: false },
  ],
  lines: [
    {
      points: [
        { x: 0, y: 120 },
        { x: 200, y: 120 },
      ],
      color: '#000000',
      size: 2,
    },
  ],
};


describe('Компонент CanvasPreview', () => {
  describe('Пустые данные', () => {
    it('рендерит пустой div, если data = null', () => {
      const { container } = render(<CanvasPreview data={null} />);
      expect(container.querySelector('svg')).not.toBeInTheDocument();
    });

    it('рендерит пустой div, если data = undefined', () => {
      const { container } = render(<CanvasPreview data={undefined} />);
      expect(container.querySelector('svg')).not.toBeInTheDocument();
    });

    it('рендерит пустой div, если objects и lines пустые', () => {
      const { container } = render(<CanvasPreview data={emptyData} />);
      expect(container.querySelector('svg')).not.toBeInTheDocument();
    });
  });

  describe('Рендер линий', () => {
    it('рендерит SVG с polyline для линий', () => {
      const { container } = render(<CanvasPreview data={linesOnly} />);
      const svg = container.querySelector('svg');
      expect(svg).toBeInTheDocument();

      const polyline = container.querySelector('polyline');
      expect(polyline).toBeInTheDocument();
      expect(polyline?.getAttribute('stroke')).toBe('#FF0000');
      expect(polyline?.getAttribute('fill')).toBe('none');
      expect(polyline?.getAttribute('stroke-linecap')).toBe('round');
    });

    it('корректно формирует точки polyline', () => {
      const { container } = render(<CanvasPreview data={linesOnly} />);
      const polyline = container.querySelector('polyline');
      expect(polyline?.getAttribute('points')).toBe('10,10 100,100 200,50');
    });
  });

  describe('Рендер объектов', () => {
    it('рендерит прямоугольник', () => {
      const { container } = render(<CanvasPreview data={objectsOnly} />);
      const rect = container.querySelector('rect');
      expect(rect).toBeInTheDocument();
      expect(rect?.getAttribute('width')).toBe('100');
      expect(rect?.getAttribute('height')).toBe('80');
      expect(rect?.getAttribute('fill')).toBe('#0000FF');
    });

    it('рендерит круг (ellipse)', () => {
      const { container } = render(<CanvasPreview data={objectsOnly} />);
      const ellipse = container.querySelector('ellipse');
      expect(ellipse).toBeInTheDocument();
      expect(ellipse?.getAttribute('rx')).toBe('40');
      expect(ellipse?.getAttribute('ry')).toBe('40');
    });

    it('рендерит треугольник (polygon)', () => {
      const { container } = render(<CanvasPreview data={objectsOnly} />);
      const polygon = container.querySelector('polygon');
      expect(polygon).toBeInTheDocument();
      expect(polygon?.getAttribute('points')).toBe('60,120 110,220 10,220');
    });
  });

  describe('Рендер текста', () => {
    it('рендерит текст с очищенным HTML', () => {
      const { container } = render(<CanvasPreview data={textObject} />);
      const text = container.querySelector('text');
      expect(text).toBeInTheDocument();
      expect(text?.textContent).toBe('Привет мир');
      expect(text?.getAttribute('font-weight')).toBe('bold');
      expect(text?.getAttribute('font-size')).toBe('24');
    });

    it('рендерит курсив и подчёркивание', () => {
      const data: CanvasData = {
        objects: [
          {
            id: 'text-1',
            type: 'text',
            x: 0,
            y: 0,
            text: 'test',
            fontSize: 16,
            bold: false,
            italic: true,
            underline: true,
          },
        ],
        lines: [],
      };
      const { container } = render(<CanvasPreview data={data} />);
      const text = container.querySelector('text');
      expect(text?.getAttribute('font-style')).toBe('italic');
      expect(text?.getAttribute('text-decoration')).toBe('underline');
    });
  });

  describe('Рендер комментария', () => {
    it('рендерит иконку комментария и текст', () => {
      const { container } = render(<CanvasPreview data={commentObject} />);
      const rects = container.querySelectorAll('rect');
      // Первый rect — иконка комментария
      expect(rects.length).toBeGreaterThanOrEqual(1);
      expect(rects[0]?.getAttribute('fill')).toBe('#F59E0B');

      const texts = container.querySelectorAll('text');
      expect(texts.length).toBeGreaterThanOrEqual(1);
      expect(texts[0]?.textContent).toBe('💬');
    });
  });

  describe('Рендер изображения', () => {
    it('рендерит image с корректным href', () => {
      const { container } = render(<CanvasPreview data={imageObject} />);
      const image = container.querySelector('image');
      expect(image).toBeInTheDocument();
      expect(image?.getAttribute('href')).toBe(imageObject.objects[0].url);
      expect(image?.getAttribute('width')).toBe('200');
    });

    it('не рендерит image, если url отсутствует', () => {
      const data: CanvasData = {
        objects: [
          { id: 'img-1', type: 'image', x: 0, y: 0, width: 100, height: 100 },
        ],
        lines: [],
      };
      const { container } = render(<CanvasPreview data={data} />);
      expect(container.querySelector('image')).not.toBeInTheDocument();
    });
  });

  describe('ViewBox и масштабирование', () => {
    it('корректно вычисляет viewBox для смешанных данных', () => {
      const { container } = render(<CanvasPreview data={mixedData} />);
      const svg = container.querySelector('svg');
      expect(svg).toBeInTheDocument();

      const viewBox = svg?.getAttribute('viewBox');
      expect(viewBox).toBeDefined();
      // viewBox должен содержать 4 числа
      const parts = viewBox?.split(' ').map(Number);
      expect(parts).toHaveLength(4);
      expect(parts!.every((n) => !Number.isNaN(n))).toBe(true);
    });

    it('использует xMinYMin meet для позиционирования', () => {
      const { container } = render(<CanvasPreview data={mixedData} />);
      const svg = container.querySelector('svg');
      expect(svg?.getAttribute('preserveAspectRatio')).toBe('xMinYMin meet');
    });

    it('применяет переданный className', () => {
      const { container } = render(<CanvasPreview data={mixedData} className="test-class" />);
      const svg = container.querySelector('svg');
      expect(svg?.classList.contains('test-class')).toBe(true);
    });
  });

  describe('Ограничения количества элементов', () => {
    it('ограничивает количество рендеримых объектов', () => {
      const objects = Array.from({ length: 200 }, (_, i) => ({
        id: `obj-${i}`,
        type: 'testRectangle' as const,
        x: i * 10,
        y: 0,
        width: 10,
        height: 10,
        color: '#000000',
      }));
      const data: CanvasData = { objects, lines: [] };

      const { container } = render(<CanvasPreview data={data} />);
      const rects = container.querySelectorAll('rect');
      // MAX_OBJECTS = 120
      expect(rects.length).toBeLessThanOrEqual(120);
    });

    it('ограничивает количество рендеримых линий', () => {
      const lines = Array.from({ length: 200 }, (_, i) => ({
        points: [
          { x: 0, y: i * 10 },
          { x: 100, y: i * 10 },
        ],
        color: '#000000',
        size: 1,
      }));
      const data: CanvasData = { objects: [], lines };

      const { container } = render(<CanvasPreview data={data} />);
      const polylines = container.querySelectorAll('polyline');
      // MAX_LINES = 80
      expect(polylines.length).toBeLessThanOrEqual(80);
    });
  });

  describe('Значения по умолчанию', () => {
    it('использует дефолтные размеры для объектов без width/height', () => {
      const data: CanvasData = {
        objects: [
          { id: 'rect-1', type: 'testRectangle', x: 0, y: 0 },
        ],
        lines: [],
      };
      const { container } = render(<CanvasPreview data={data} />);
      const rect = container.querySelector('rect');
      expect(rect?.getAttribute('width')).toBe('100');
      expect(rect?.getAttribute('height')).toBe('100');
    });

    it('использует дефолтный цвет, если color не указан', () => {
      const data: CanvasData = {
        objects: [
          { id: 'rect-1', type: 'testRectangle', x: 0, y: 0, width: 50, height: 50 },
        ],
        lines: [],
      };
      const { container } = render(<CanvasPreview data={data} />);
      const rect = container.querySelector('rect');
      expect(rect?.getAttribute('fill')).toBe('#6B78E5');
    });
  });
});