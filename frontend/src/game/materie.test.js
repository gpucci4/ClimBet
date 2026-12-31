import { describe, expect, it } from 'vitest';
import { FINALE, MATERIE, categoriaDellaPartita, nomeMateria } from './materie.js';

describe('materie', () => {
  it('8 materie della banca domande', () => {
    expect(MATERIE).toHaveLength(8);
  });

  it('la materia della partita viene dal backend, altrimenti dalla scelta salvata', () => {
    expect(categoriaDellaPartita({ category: 'Fisica' }, null)).toBe('Fisica');
    expect(categoriaDellaPartita({ category: null }, 'Fisica')).toBe(FINALE);
    // backend che non conosce ancora category: vale la scelta salvata nel browser
    expect(categoriaDellaPartita({}, 'Fisica')).toBe('Fisica');
    expect(categoriaDellaPartita({}, undefined)).toBe(FINALE);
  });

  it('Reti di calcolatori si mostra come Reti di telecomunicazioni (al backend resta il nome della banca)', () => {
    expect(nomeMateria('Reti di calcolatori')).toBe('Reti di telecomunicazioni');
    expect(nomeMateria('Fisica')).toBe('Fisica');
    expect(MATERIE).toContain('Reti di calcolatori');
  });
});
