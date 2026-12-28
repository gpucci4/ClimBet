import { describe, expect, it } from 'vitest';
import { CANZONI } from './canzoni.js';
import { battutaAlPasso, hz, righeMelodia } from './music.js';

describe('canzoni', () => {
  for (const [nome, def] of Object.entries(CANZONI)) {
    describe(nome, () => {
      it('ogni battuta dura 16 sedicesimi e usa un accordo che esiste', () => {
        def.bars.forEach(([accordo, melodia], i) => {
          expect(def.chords[accordo], `battuta ${i + 1}: accordo ${accordo}`).toBeDefined();
          expect(melodia.reduce((s, [, d]) => s + d, 0), `battuta ${i + 1}`).toBe(16);
        });
      });

      it('tutte le note sono valide', () => {
        const note = [
          ...Object.values(def.chords).flat(),
          ...def.bars.flatMap(([, melodia]) => melodia.map(([n]) => n).filter(Boolean)),
        ];
        note.forEach((n) => expect(Number.isFinite(hz(n)), n).toBe(true));
      });

      it('i pattern sono lunghi 16', () => {
        const pattern = [
          def.bass?.pattern, def.arp?.pattern, def.drums?.kick, def.drums?.snare, def.drums?.hat,
          ...def.bars.flatMap(([, , o = {}]) => Object.values(o.drums ?? {})),
        ].filter(Boolean);
        pattern.forEach((p) => expect(p).toHaveLength(16));
      });

      it("l'introduzione non si ripete", () => {
        const n = def.bars.length;
        const da = def.loopFrom ?? 0;
        expect(battutaAlPasso(def, (n - 1) * 16)).toBe(n - 1);
        expect(battutaAlPasso(def, n * 16)).toBe(da);
      });
    });
  }
});

describe('note e melodie', () => {
  it('La4 = 440 Hz, Do#5 un semitono sopra Do5', () => {
    expect(hz('A4')).toBeCloseTo(440);
    expect(hz('C#5') / hz('C5')).toBeCloseTo(2 ** (1 / 12));
  });

  it('una melodia diventa 16 caselle con le note dove partono', () => {
    const riga = righeMelodia([['C5', 4], [null, 4], ['E5', 8]]);
    expect(riga).toHaveLength(16);
    expect(riga[0]).toEqual(['C5', 4]);
    expect(riga[4]).toBeNull();
    expect(riga[8]).toEqual(['E5', 8]);
  });
});
