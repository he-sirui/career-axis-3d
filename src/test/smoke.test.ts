import { describe, expect, it } from 'vitest';
import { cn } from '@/lib/utils';

describe('scaffold smoke', () => {
  it('cn merges tailwind classes', () => {
    expect(cn('px-2', 'px-4')).toBe('px-4');
  });
});
