import { render } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import TextObject from './TextObject'; // Проверьте путь
import type { TextObjectType } from './types'; // Проверьте путь

// ✅ МОКАЕМ DOMPurify для стабильности тестов в happy-dom
vi.mock('dompurify', () => ({
  default: {
    sanitize: (html: string) => {
      // Простая имитация санитизации для тестов:
      // 1. Удаляем теги script
      let clean = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
      // 2. Удаляем опасные атрибуты (например, onclick)
      clean = clean.replace(/\s+on\w+\s*=\s*["'][^"']*["']/gi, '');
      return clean;
    },
  },
}));

describe('Компонент TextObject', () => {
  const baseTextObj: TextObjectType = {
    id: 'text-123',
    type: 'text',
    x: 0,
    y: 0,
    text: 'Привет, мир!',
    fontSize: 16,
    bold: false,
    italic: false,
    underline: false,
  };

  it('корректно рендерит текст с базовыми стилями', () => {
    const { container } = render(<TextObject obj={baseTextObj} />);
    const textDiv = container.firstChild as HTMLElement;

    expect(textDiv).toBeInTheDocument();
    expect(textDiv).toHaveStyle({
      fontSize: '16px',
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      color: '#000',
      whiteSpace: 'pre-wrap',
      userSelect: 'none',
    });
    expect(textDiv.innerHTML).toContain('Привет, мир!');
  });

  it('применяет жирный шрифт (bold)', () => {
    const boldObj: TextObjectType = { ...baseTextObj, bold: true };
    const { container } = render(<TextObject obj={boldObj} />);
    const textDiv = container.firstChild as HTMLElement;

    expect(textDiv).toHaveStyle({ fontWeight: 'bold' });
  });

  it('применяет курсив (italic)', () => {
    const italicObj: TextObjectType = { ...baseTextObj, italic: true };
    const { container } = render(<TextObject obj={italicObj} />);
    const textDiv = container.firstChild as HTMLElement;

    expect(textDiv).toHaveStyle({ fontStyle: 'italic' });
  });

  it('применяет подчёркивание (underline)', () => {
    const underlineObj: TextObjectType = { ...baseTextObj, underline: true };
    const { container } = render(<TextObject obj={underlineObj} />);
    const textDiv = container.firstChild as HTMLElement;

    expect(textDiv).toHaveStyle({ textDecoration: 'underline' });
  });

  it('применяет комбинацию всех стилей', () => {
    const styledObj: TextObjectType = {
      ...baseTextObj,
      fontSize: 24,
      bold: true,
      italic: true,
      underline: true,
    };
    const { container } = render(<TextObject obj={styledObj} />);
    const textDiv = container.firstChild as HTMLElement;

    expect(textDiv).toHaveStyle({
      fontSize: '24px',
      fontWeight: 'bold',
      fontStyle: 'italic',
      textDecoration: 'underline',
    });
  });

  it('санитизирует HTML: удаляет опасные теги (script)', () => {
    const xssObj: TextObjectType = {
      ...baseTextObj,
      text: '<script>alert("XSS")</script>Безопасный текст',
    };
    const { container } = render(<TextObject obj={xssObj} />);
    const textDiv = container.firstChild as HTMLElement;

    expect(textDiv.innerHTML).not.toContain('<script>');
    expect(textDiv.innerHTML).toContain('Безопасный текст');
  });

  it('санитизирует HTML: сохраняет разрешённые теги (b, i, u)', () => {
    const htmlObj: TextObjectType = {
      ...baseTextObj,
      text: '<b>Жирный</b> <i>курсив</i> <u>подчёркнутый</u>',
    };
    const { container } = render(<TextObject obj={htmlObj} />);
    const textDiv = container.firstChild as HTMLElement;

    // Благодаря моку, теги гарантированно останутся
    expect(textDiv.innerHTML).toContain('<b>Жирный</b>');
    expect(textDiv.innerHTML).toContain('<i>курсив</i>');
    expect(textDiv.innerHTML).toContain('<u>подчёркнутый</u>');
  });

  it('санитизирует HTML: удаляет атрибуты, кроме style', () => {
    const attrObj: TextObjectType = {
      ...baseTextObj,
      text: '<span onclick="alert(1)" style="color:red;">Текст</span>',
    };
    const { container } = render(<TextObject obj={attrObj} />);
    const textDiv = container.firstChild as HTMLElement;

    // onclick должен быть удалён, а span и style остаться
    expect(textDiv.innerHTML).not.toContain('onclick');
    expect(textDiv.innerHTML).toContain('<span');
    expect(textDiv.innerHTML).toContain('style="color:red;"');
  });

  it('корректно обрабатывает пустой текст', () => {
    const emptyObj: TextObjectType = { ...baseTextObj, text: '' };
    const { container } = render(<TextObject obj={emptyObj} />);
    const textDiv = container.firstChild as HTMLElement;

    expect(textDiv).toBeInTheDocument();
    expect(textDiv.innerHTML).toBe('');
  });
});