import { describe, expect, it } from 'vitest';
import { clampScale, levelOf, outOfTen, scalePercent, strengthOf, summarizeCategories } from './results.js';

describe('livelli e scala del rating', () => {
  it('usa le soglie del backend (900 e 1100)', () => {
    expect(levelOf(899)).toBe('Principiante');
    expect(levelOf(900)).toBe('Intermedio');
    expect(levelOf(1100)).toBe('Avanzato');
  });

  it('tiene il segno "Tu" dentro la scala', () => {
    expect(clampScale(200)).toBe(500);
    expect(scalePercent(500)).toBe(0);
    expect(scalePercent(1100)).toBe(50);
    expect(scalePercent(3000)).toBe(100);
  });

  it('a 1000 si azzeccano 5 domande medie su 10, di più con rating alto', () => {
    expect(outOfTen(1000)).toBe(5);
    expect(outOfTen(1400)).toBe(9);
    expect(outOfTen(600)).toBe(1);
  });

  it('una strength sconosciuta diventa "average"', () => {
    expect(strengthOf('weak')).toBe('weak');
    expect(strengthOf('boh')).toBe('average');
  });
});

describe('riassunto delle materie', () => {
  const cats = [
    { category: 'Fisica', strength: 'strong' },
    { category: 'Basi di dati', strength: 'average' },
    { category: 'Reti di calcolatori', strength: 'weak' },
    { category: 'Sistemi operativi', strength: 'few_answers' },
  ];

  it('la più forte è la prima, la più debole l\'ultima con abbastanza risposte', () => {
    const s = summarizeCategories(cats);
    expect(s.best.category).toBe('Fisica');
    expect(s.worst.category).toBe('Reti di calcolatori');
    expect(s.weak).toEqual(['Reti di calcolatori']);
    expect(s.strong).toEqual(['Fisica']);
    expect(s.few).toEqual(['Sistemi operativi']);
  });

  it('con una sola materia giudicabile non c\'è la più debole; senza materie niente', () => {
    expect(summarizeCategories(cats.slice(0, 1)).worst).toBeNull();
    expect(summarizeCategories(undefined).best).toBeNull();
  });
});
