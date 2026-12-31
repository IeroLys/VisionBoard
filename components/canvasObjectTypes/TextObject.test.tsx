import { render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import TextObject from './TextObject';
import type { TextObjectType } from './types';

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
    expect(textDiv.textContent).toBe('Привет, мир!');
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

  it('React экранирует HTML-теги (XSS защита)', () => {
    const xssObj: TextObjectType = {
      ...baseTextObj,
      text: '<script>alert("XSS")</script>Безопасный текст',
    };
    const { container } = render(<TextObject obj={xssObj} />);
    const textDiv = container.firstChild as HTMLElement;

    expect(textDiv.textContent).toContain('<script>alert("XSS")</script>');
    expect(textDiv.textContent).toContain('Безопасный текст');
    expect(textDiv.querySelector('script')).toBeNull();
  });

  it('React экранирует HTML-атрибуты', () => {
    const attrObj: TextObjectType = {
      ...baseTextObj,
      text: '<span onclick="alert(1)" style="color:red;">Текст</span>',
    };
    const { container } = render(<TextObject obj={attrObj} />);
    const textDiv = container.firstChild as HTMLElement;

    expect(textDiv.textContent).toContain('<span onclick="alert(1)" style="color:red;">Текст</span>');
    expect(textDiv.querySelector('span')).toBeNull();
  });

  it('корректно обрабатывает пустой текст', () => {
    const emptyObj: TextObjectType = { ...baseTextObj, text: '' };
    const { container } = render(<TextObject obj={emptyObj} />);
    const textDiv = container.firstChild as HTMLElement;

    expect(textDiv).toBeInTheDocument();
    expect(textDiv.textContent).toBe('');
  });

  it('сохраняет переносы строк через whiteSpace: pre-wrap', () => {
    const multilineObj: TextObjectType = {
      ...baseTextObj,
      text: 'Строка 1\nСтрока 2\nСтрока 3',
    };
    const { container } = render(<TextObject obj={multilineObj} />);
    const textDiv = container.firstChild as HTMLElement;

    expect(textDiv.textContent).toBe('Строка 1\nСтрока 2\nСтрока 3');
    expect(textDiv).toHaveStyle({ whiteSpace: 'pre-wrap' });
  });
});