// Contorni (in pixel 4K) delle parti di sfondo che stanno davanti ai nani: vedi <PrimoPiano>.

// Schermate 01 e 03: fiche a sinistra, ringhiera curva, pila di fiche blu e fiche rosse a destra,
// fino al bordo della pergamena (x 2040).
export const RINGHIERA_01_03 = [
  [0, 2160], [0, 1715], [60, 1700], [330, 1700], [380, 1725], [380, 1875],
  [500, 1848], [700, 1808], [900, 1772], [1100, 1740], [1300, 1713], [1530, 1700],
  [1530, 1610], [1580, 1590], [1780, 1590], [1825, 1610], [1825, 1640],
  [2040, 1640], [2040, 2160],
];

// Spostamento del vecchio nano rosso (sprite a mezzo busto). Con i nani animati la posizione è in
// posizioni.json → nani_animati.schermate e la ringhiera non serve più: il nano intero sta davanti.
export const NANO_ROSSO_DX = 160;
