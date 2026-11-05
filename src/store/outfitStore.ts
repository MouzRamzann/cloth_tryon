import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { historyOf, push, redo, undo, type History } from '@/lib/history';
import { DEFAULT_OUTFIT, sanitizeOutfit, type Outfit } from '@/lib/outfit';

type OutfitState = {
  history: History<Outfit>;
  /** Apply a pure edit. Records an undo step only when the outfit actually changed. */
  edit: (fn: (outfit: Outfit) => Outfit) => void;
  undo: () => void;
  redo: () => void;
  /** Replace the outfit (e.g. when opening a saved look). Clears history. */
  load: (outfit: Outfit) => void;
};

export const useOutfitStore = create<OutfitState>()(
  persist(
    (set) => ({
      history: historyOf(DEFAULT_OUTFIT),
      edit: (fn) => set((s) => ({ history: push(s.history, fn(s.history.present)) })),
      undo: () => set((s) => ({ history: undo(s.history) })),
      redo: () => set((s) => ({ history: redo(s.history) })),
      load: (outfit) => set({ history: historyOf(outfit) }),
    }),
    {
      name: 'lookbook.outfit',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ outfit: s.history.present }),
      merge: (persisted, current) => {
        const saved = (persisted as { outfit?: unknown } | undefined)?.outfit;
        return saved ? { ...current, history: historyOf(sanitizeOutfit(saved)) } : current;
      },
    },
  ),
);

export const useOutfit = () => useOutfitStore((s) => s.history.present);
