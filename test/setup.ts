
import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

vi.stubGlobal('ResizeObserver', vi.fn().mockImplementation((callback: ResizeObserverCallback) => {
  callback([{ contentRect: { width: 800, height: 600 } } as ResizeObserverEntry], {} as ResizeObserver);
  return { observe: vi.fn(), disconnect: vi.fn() };
}));

Element.prototype.getBoundingClientRect = vi.fn(() => ({
  width: 800,
  height: 600,
  top: 0,
  left: 0,
  bottom: 600,
  right: 800,
  x: 0,
  y: 0,
  toJSON: () => {},
}));

vi.stubGlobal('requestAnimationFrame', vi.fn((cb: FrameRequestCallback) => setTimeout(cb, 0)));
vi.stubGlobal('cancelAnimationFrame', vi.fn());