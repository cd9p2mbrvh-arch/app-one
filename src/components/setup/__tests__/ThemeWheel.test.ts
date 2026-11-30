import { ringColor, sliceAt } from '../ThemeWheel';

const COLORS = ['#C4A15E', '#C27A62', '#7C9EBE', '#BF8495'];

describe('theme wheel colours', () => {
  it('shows each theme’s own colour at the middle of its slice', () => {
    expect(ringColor(COLORS, 45)).toBe('rgb(196, 161, 94)');
    expect(ringColor(COLORS, 135)).toBe('rgb(194, 122, 98)');
    expect(ringColor(COLORS, 225)).toBe('rgb(124, 158, 190)');
    expect(ringColor(COLORS, 315)).toBe('rgb(191, 132, 149)');
  });

  it('blends half-way at the border between two themes', () => {
    // Between Abundance and Strength (90°): the average of the two.
    expect(ringColor(COLORS, 90)).toBe('rgb(195, 142, 96)');
  });
});

describe('theme wheel taps', () => {
  it('finds the slice under a tap (clockwise from the top)', () => {
    const c = 100;
    expect(sliceAt(150, 40, c, 4)).toBe(0); // top right
    expect(sliceAt(150, 160, c, 4)).toBe(1); // bottom right
    expect(sliceAt(40, 160, c, 4)).toBe(2); // bottom left
    expect(sliceAt(40, 40, c, 4)).toBe(3); // top left
  });
});
