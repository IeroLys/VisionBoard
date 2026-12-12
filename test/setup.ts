// test/setup.ts

// ✅ ЭТА СТРОКА РЕШАЕТ ПРОБЛЕМУ: Глобально добавляет матчеры toBeInTheDocument, toBeDisabled и т.д.
import '@testing-library/jest-dom/vitest';

import { vi } from 'vitest';

// 1. Мок ResizeObserver как класс (поддерживает оператор 'new')
class ResizeObserverMock {
  constructor(callback: ResizeObserverCallback) {
    const mockEntry = {
      contentRect: { 
        width: 800, height: 600, top: 0, left: 0, bottom: 600, right: 800, x: 0, y: 0, toJSON: () => ({}) 
      } as DOMRectReadOnly,
    } as ResizeObserverEntry;
    
    callback([mockEntry], this as unknown as ResizeObserver);
  }
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
vi.stubGlobal('ResizeObserver', ResizeObserverMock);

// 2. Мок getBoundingClientRect для корректной работы расчетов координат
const mockGetBoundingClientRect = vi.fn(() => ({
  width: 800,
  height: 600,
  top: 0,
  left: 0,
  bottom: 600,
  right: 800,
  x: 0,
  y: 0,
  toJSON: () => ({}),
}));
Element.prototype.getBoundingClientRect = mockGetBoundingClientRect;