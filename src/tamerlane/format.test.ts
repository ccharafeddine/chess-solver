import { describe, expect, it } from 'vitest';
import { isDarkSquare } from './format';

describe('checkered board style', () => {
  it('makes a1 dark and alternates along files and ranks', () => {
    expect(isDarkSquare(0, 0)).toBe(true); // a1
    expect(isDarkSquare(1, 0)).toBe(false); // b1
    expect(isDarkSquare(0, 1)).toBe(false); // a2
    expect(isDarkSquare(10, 9)).toBe(false); // k10
    expect(isDarkSquare(10, 0)).toBe(true); // k1
  });
  it('splits the 110 main squares into 55 dark and 55 light', () => {
    let dark = 0;
    for (let f = 0; f < 11; f++) for (let r = 0; r < 10; r++) if (isDarkSquare(f, r)) dark++;
    expect(dark).toBe(55);
  });
});
