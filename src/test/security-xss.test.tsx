import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SafeHtml } from '@/shared/ui/atoms/SafeHtml';

describe('XSS Security Tests', () => {
  it('should sanitize script tags in SafeHtml', () => {
    const maliciousHtml = '<script>alert("xss")</script><p>Hello</p>';
    render(<SafeHtml html={maliciousHtml} />);
    expect(screen.queryByText('alert("xss")')).not.toBeInTheDocument();
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  it('should sanitize onerror in images', () => {
    const maliciousHtml = '<img src=x onerror=alert(1)>';
    const { container } = render(<SafeHtml html={maliciousHtml} />);
    expect(container.querySelector('[onerror]')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });
});

describe('SafeHtml allowlist', () => {
  it('drops unquoted and obfuscated javascript: links but keeps the text', () => {
    const { container } = render(
      <SafeHtml html={'<a href=javascript:alert(1)>uno</a><a href="java&#9;script:alert(1)">dos</a>'} />,
    );
    expect(container.querySelector('a')).toBeNull();
    expect(container.textContent).toBe('unodos');
  });

  it('rejects data: images and strips style and unknown attributes', () => {
    const { container } = render(
      <SafeHtml html={'<img src="data:image/svg+xml;base64,AAAA"><p style="color:red" class="x" id="y">texto</p>'} />,
    );
    expect(container.querySelector('img')).toBeNull();
    const p = container.querySelector('p');
    expect(p?.getAttribute('style')).toBeNull();
    expect(p?.getAttribute('class')).toBeNull();
    expect(p?.getAttribute('id')).toBeNull();
  });

  it('keeps safe https links with rel and target', () => {
    const { container } = render(<SafeHtml html={'<a href="https://ejemplo.com" onclick="x()">ver</a>'} />);
    const a = container.querySelector('a');
    expect(a?.getAttribute('href')).toBe('https://ejemplo.com');
    expect(a?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(a?.getAttribute('onclick')).toBeNull();
  });
});
