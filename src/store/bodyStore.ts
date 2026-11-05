import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_BODY, sanitizeBody, type BodyConfig } from '@/lib/body';

type BodyState = {
  body: BodyConfig;
  setBody: (patch: Partial<BodyConfig>) => void;
  resetBody: () => void;
};

export const useBodyStore = create<BodyState>()(
  persist(
    (set) => ({
      body: DEFAULT_BODY,
      setBody: (patch) => set((s) => ({ body: { ...s.body, ...patch } })),
      resetBody: () => set({ body: DEFAULT_BODY }),
    }),
    {
      name: 'lookbook.body',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ body: s.body }),
      merge: (persisted, current) => ({
        ...current,
        body: sanitizeBody((persisted as { body?: Partial<BodyConfig> } | undefined)?.body ?? {}),
      }),
    },
  ),
);
