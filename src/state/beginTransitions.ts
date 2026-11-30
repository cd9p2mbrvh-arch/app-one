import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import {
  BEGIN_TRANSITIONS,
  nextTransition,
  type BeginTransition,
} from '@/components/begin/transitions';

export const BEGIN_TRANSITIONS_STORAGE_KEY = 'app-one/begin-transitions';

type Record = { seen: BeginTransition[]; last: BeginTransition | null };

type Store = {
  byProfile: { [profileId: string]: Record };
  /** Picks the transition for this profile's next Begin and remembers it. */
  pick: (profileId: string) => BeginTransition;
  /** Chooses the next transition without saving it (decided ahead of the tap). */
  peek: (profileId: string) => BeginTransition;
  /** Remembers that this transition was shown. */
  record: (profileId: string, shown: BeginTransition) => void;
};

const isTransition = (v: unknown): v is BeginTransition =>
  (BEGIN_TRANSITIONS as readonly unknown[]).includes(v);

/** Which Begin transitions each profile has seen, so the first five never repeat. */
export const useBeginTransitions = create<Store>()(
  persist(
    (set, get) => ({
      byProfile: {},
      pick: (profileId) => {
        const next = get().peek(profileId);
        get().record(profileId, next);
        return next;
      },
      peek: (profileId) => {
        const before = get().byProfile[profileId] ?? { seen: [], last: null };
        return nextTransition(before.seen, before.last);
      },
      record: (profileId, shown) => {
        const before = get().byProfile[profileId] ?? { seen: [], last: null };
        const seen = before.seen.includes(shown) ? before.seen : [...before.seen, shown];
        set({ byProfile: { ...get().byProfile, [profileId]: { seen, last: shown } } });
      },
    }),
    {
      name: BEGIN_TRANSITIONS_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ byProfile }) => ({ byProfile }),
      merge: (persisted, current) => {
        const raw = (persisted as { byProfile?: unknown } | undefined)?.byProfile;
        const byProfile: Store['byProfile'] = {};
        if (raw && typeof raw === 'object') {
          for (const [id, r] of Object.entries(raw as { [k: string]: Partial<Record> })) {
            byProfile[id] = {
              seen: Array.isArray(r?.seen) ? r.seen.filter(isTransition) : [],
              last: isTransition(r?.last) ? r.last : null,
            };
          }
        }
        return { ...current, byProfile };
      },
    },
  ),
);
