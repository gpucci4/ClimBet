import { describe, expect, it } from 'vitest';
import { livelloPuntata } from './sfx.js';

describe('livelloPuntata', () => {
  it('minimo, metà, tre quarti, tutto', () => {
    expect(livelloPuntata(100, 1000)).toBe(0);
    expect(livelloPuntata(300, 1000)).toBe(0);
    expect(livelloPuntata(500, 1000)).toBe(1);
    expect(livelloPuntata(800, 1000)).toBe(2);
    expect(livelloPuntata(1000, 1000)).toBe(3);
  });
  it('saldo a zero non rompe niente', () => {
    expect(livelloPuntata(100, 0)).toBe(0);
  });
});
