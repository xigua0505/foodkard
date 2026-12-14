import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AppData, Entry, Plan, Profile, WeightEntry } from '../types';
import { createDemoRecords } from '../lib/demoData';
import { calcPlan, latestWeight, macroFromPer100g } from '../lib/nutrition';
import { createDefaultData, loadData, saveData, uid } from '../lib/storage';
import { todayISO } from '../lib/date';

type NewEntry = Omit<Entry, 'id' | 'createdAt'>;

interface AppContextValue {
  data: AppData;
  plan: Plan;
  currentWeight: number;
  entriesForDate: (date: string) => Entry[];
  entriesByMeal: (date: string, meal: Entry['meal']) => Entry[];
  completeOnboarding: (profile: Profile) => void;
  updateProfile: (profile: Profile) => void;
  addEntry: (entry: NewEntry) => Entry;
  addEntries: (entries: NewEntry[]) => void;
  updateEntry: (id: string, patch: Partial<Entry>) => void;
  deleteEntry: (id: string) => void;
  logWeight: (date: string, kg: number) => void;
  deleteWeight: (id: string) => void;
  loadDemo: () => void;
  clearRecords: () => void;
  replaceData: (data: AppData) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function addTombstones(
  previous: Record<string, number> | undefined,
  ids: string[],
  timestamp: number,
): Record<string, number> {
  const next = { ...(previous || {}) };
  for (const id of ids) next[id] = timestamp;
  return next;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => loadData());

  useEffect(() => {
    saveData(data);
  }, [data]);

  const currentWeight = useMemo(
    () => latestWeight(data.weights, data.profile.startWeightKg),
    [data.weights, data.profile.startWeightKg],
  );

  const plan = useMemo(() => calcPlan(data.profile, currentWeight), [data.profile, currentWeight]);

  const entriesForDate = useCallback(
    (date: string) => data.entries.filter((entry) => entry.date === date),
    [data.entries],
  );

  const entriesByMeal = useCallback(
    (date: string, meal: Entry['meal']) =>
      data.entries.filter((entry) => entry.date === date && entry.meal === meal),
    [data.entries],
  );

  const completeOnboarding = useCallback((profile: Profile) => {
    setData((previous) => {
      const weights = [...previous.weights];
      const today = todayISO();
      const now = Date.now();
      if (!weights.length) {
        weights.push({
          id: uid(),
          date: today,
          kg: profile.startWeightKg,
          createdAt: now,
          updatedAt: now,
        });
      }
      return {
        ...previous,
        onboarded: true,
        profile: { ...profile, createdAt: profile.createdAt || today },
        profileUpdatedAt: now,
        weights,
      };
    });
  }, []);

  const updateProfile = useCallback((profile: Profile) => {
    setData((previous) => ({
      ...previous,
      profile,
      onboarded: true,
      profileUpdatedAt: Date.now(),
    }));
  }, []);

  const addEntry = useCallback((entry: NewEntry) => {
    const now = Date.now();
    const complete: Entry = { ...entry, id: uid(), createdAt: now, updatedAt: now };
    setData((previous) => ({ ...previous, entries: [...previous.entries, complete] }));
    return complete;
  }, []);

  const addEntries = useCallback((entries: NewEntry[]) => {
    const now = Date.now();
    const complete = entries.map((entry, index) => ({
      ...entry,
      id: uid(),
      createdAt: now + index,
      updatedAt: now + index,
    }));
    setData((previous) => ({ ...previous, entries: [...previous.entries, ...complete] }));
  }, []);

  const updateEntry = useCallback((id: string, patch: Partial<Entry>) => {
    setData((previous) => ({
      ...previous,
      entries: previous.entries.map((entry) => {
        if (entry.id !== id) return entry;
        const now = Date.now();
        const next = { ...entry, ...patch, updatedAt: now };
        // 若修改了克数但营养值没有一起传入，按原比例换算
        if (typeof patch.grams === 'number' && patch.kcal === undefined && entry.grams > 0) {
          const per100g = {
            kcal: (entry.kcal / entry.grams) * 100,
            protein: (entry.protein / entry.grams) * 100,
            carbs: (entry.carbs / entry.grams) * 100,
            fat: (entry.fat / entry.grams) * 100,
          };
          const macro = macroFromPer100g(per100g, next.grams);
          next.kcal = macro.kcal;
          next.protein = macro.protein;
          next.carbs = macro.carbs;
          next.fat = macro.fat;
        }
        return next;
      }),
    }));
  }, []);

  const deleteEntry = useCallback((id: string) => {
    setData((previous) => {
      const now = Date.now();
      return {
        ...previous,
        entries: previous.entries.filter((entry) => entry.id !== id),
        deletedEntries: addTombstones(previous.deletedEntries, [id], now),
      };
    });
  }, []);

  const logWeight = useCallback((date: string, kg: number) => {
    setData((previous) => {
      const now = Date.now();
      const existing = previous.weights.find((item) => item.date === date);
      const nextWeights: WeightEntry[] = existing
        ? previous.weights.map((item) =>
            item.date === date ? { ...item, kg, createdAt: now, updatedAt: now } : item,
          )
        : [
            ...previous.weights,
            { id: uid(), date, kg, createdAt: now, updatedAt: now },
          ];
      return { ...previous, weights: nextWeights };
    });
  }, []);

  const deleteWeight = useCallback((id: string) => {
    setData((previous) => {
      const now = Date.now();
      return {
        ...previous,
        weights: previous.weights.filter((item) => item.id !== id),
        deletedWeights: addTombstones(previous.deletedWeights, [id], now),
      };
    });
  }, []);

  const loadDemo = useCallback(() => {
    setData((previous) => {
      const now = Date.now();
      const demo = createDemoRecords(previous.profile);
      const deletedEntries = addTombstones(
        previous.deletedEntries,
        previous.entries.map((entry) => entry.id),
        now,
      );
      const deletedWeights = addTombstones(
        previous.deletedWeights,
        previous.weights.map((weight) => weight.id),
        now,
      );
      return {
        ...previous,
        onboarded: true,
        entries: demo.entries.map((entry) => ({ ...entry, updatedAt: entry.createdAt })),
        weights: demo.weights.map((weight) => ({ ...weight, updatedAt: weight.createdAt })),
        deletedEntries,
        deletedWeights,
      };
    });
  }, []);

  const clearRecords = useCallback(() => {
    setData((previous) => {
      const now = Date.now();
      return {
        ...previous,
        entries: [],
        weights: [],
        deletedEntries: addTombstones(
          previous.deletedEntries,
          previous.entries.map((entry) => entry.id),
          now,
        ),
        deletedWeights: addTombstones(
          previous.deletedWeights,
          previous.weights.map((weight) => weight.id),
          now,
        ),
      };
    });
  }, []);

  const replaceData = useCallback((next: AppData) => {
    setData({ ...createDefaultData(), ...next, version: 1 });
  }, []);

  const value: AppContextValue = {
    data,
    plan,
    currentWeight,
    entriesForDate,
    entriesByMeal,
    completeOnboarding,
    updateProfile,
    addEntry,
    addEntries,
    updateEntry,
    deleteEntry,
    logWeight,
    deleteWeight,
    loadDemo,
    clearRecords,
    replaceData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp 必须在 AppProvider 内使用');
  return context;
}
