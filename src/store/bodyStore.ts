import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { applyBodyPatch, DEFAULT_BODY, sanitizeBody, type BodyConfig } from '@/lib/body';

type BodyState = {
  body: BodyConfig;
  setBody: (patch: Partial<BodyConfig>) => void;
  resetBody: () => void;
};

export const useBodyStore = create<BodyState>()(
  persist(
    (set) => ({
      body: DEFAULT_BODY,
      setBody: (patch) => set((s) => ({ body: applyBodyPatch(s.body, patch) })),
      resetBody: () => set({ body: DEFAULT_BODY }),
    }),
    {
      name: 'lookbook.body',
      version: 2,
      // v1 had no `shape`; sanitizeBody (in merge) fills it from the saved build and height.
      migrate: (persisted) => persisted as { body: BodyConfig },
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ body: s.body }),
      merge: (persisted, current) => ({
        ...current,
        body: sanitizeBody((persisted as { body?: Partial<BodyConfig> } | undefined)?.body ?? {}),
      }),
    },
  ),
);
