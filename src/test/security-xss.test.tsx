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
    render(<SafeHtml html={maliciousHtml} />);
    const img = screen.queryByRole('img');
    expect(img).not.toHaveAttribute('onerror');
  });
});
