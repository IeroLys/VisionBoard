import '@testing-library/jest-dom/vitest';

import { vi } from 'vitest';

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