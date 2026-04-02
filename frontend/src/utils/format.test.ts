import { describe, it, expect } from 'vitest';
import {
  formatPrice,
  formatOrderNumber,
  truncate,
  capitalize,
  formatStatus,
  formatPhone,
} from './format';

describe('formatPrice', () => {
  it('formats cents to USD currency', () => {
    expect(formatPrice(1000)).toBe('1.000 DT');
    expect(formatPrice(12340)).toBe('12.340 DT');
    expect(formatPrice(0)).toBe('0.000 DT');
    expect(formatPrice(990)).toBe('0.990 DT');
  });

  it('handles large amounts', () => {
    expect(formatPrice(1000000)).toBe('1000.000 DT');
    expect(formatPrice(12345670)).toBe('12345.670 DT');
  });
});

describe('formatOrderNumber', () => {
  it('formats order number to short display format', () => {
    expect(formatOrderNumber('20240126-0001')).toBe('#0001');
    expect(formatOrderNumber('20240126-0123')).toBe('#0123');
  });

  it('handles simple numbers', () => {
    expect(formatOrderNumber('0001')).toBe('#0001');
  });
});

describe('truncate', () => {
  it('returns original text if shorter than max', () => {
    expect(truncate('Hello', 10)).toBe('Hello');
  });

  it('truncates with ellipsis', () => {
    expect(truncate('Hello World', 8)).toBe('Hello...');
  });

  it('handles exact length', () => {
    expect(truncate('Hello', 5)).toBe('Hello');
  });
});

describe('capitalize', () => {
  it('capitalizes first letter', () => {
    expect(capitalize('hello')).toBe('Hello');
    expect(capitalize('HELLO')).toBe('Hello');
    expect(capitalize('hELLO')).toBe('Hello');
  });

  it('handles single character', () => {
    expect(capitalize('h')).toBe('H');
  });

  it('handles empty string', () => {
    expect(capitalize('')).toBe('');
  });
});

describe('formatStatus', () => {
  it('converts snake_case to Title Case', () => {
    expect(formatStatus('pending')).toBe('Pending');
    expect(formatStatus('in_progress')).toBe('In Progress');
    expect(formatStatus('order_completed')).toBe('Order Completed');
  });
});

describe('formatPhone', () => {
  it('formats 10-digit phone numbers', () => {
    expect(formatPhone('5551234567')).toBe('(555) 123-4567');
  });

  it('formats 11-digit phone numbers with country code', () => {
    expect(formatPhone('15551234567')).toBe('+1 (555) 123-4567');
  });

  it('returns original for other formats', () => {
    expect(formatPhone('+44 20 7123 4567')).toBe('+44 20 7123 4567');
  });
});
