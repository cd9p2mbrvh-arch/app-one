import { act } from '@testing-library/react-native';

import { useBeginTransitions } from '../beginTransitions';

beforeEach(async () => {
  await act(() => useBeginTransitions.setState({ byProfile: {} }));
});

describe('Begin transitions per profile', () => {
  it('gives each profile all five before repeating', () => {
    const pick = (id: string) => useBeginTransitions.getState().pick(id);
    const anna = Array.from({ length: 5 }, () => pick('anna'));
    const ben = Array.from({ length: 5 }, () => pick('ben'));
    expect(new Set(anna).size).toBe(5);
    expect(new Set(ben).size).toBe(5);
    expect(useBeginTransitions.getState().byProfile.anna.seen).toHaveLength(5);
  });

  it('never repeats the last one later on', () => {
    const pick = () => useBeginTransitions.getState().pick('anna');
    let last = pick();
    for (let i = 0; i < 40; i++) {
      const next = pick();
      expect(next).not.toBe(last);
      last = next;
    }
  });
});
