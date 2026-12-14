import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import type { AppData, Entry, Plan, Profile, WeightEntry } from '../types';
import { createDemoRecords } from '../lib/demoData';
import { calcPlan, latestWeight, macroFromPer100g } from '../lib/nutrition';
import { createDefaultData, loadData, saveData, uid } from '../lib/storage';
import { todayISO } from '../lib/date';
import {
  ensureManagedSession,
  getServerUrl,
  getSyncCode,
  joinWithSyncCode,
  loadRemoteData,
  saveRemoteData,
} from '../lib/managedAI';

type NewEntry = Omit<Entry, 'id' | 'createdAt'>;

export type SyncStatus = 'checking' | 'synced' | 'syncing' | 'local' | 'error';

export interface SyncInfo {
  status: SyncStatus;
  message: string;
  code: string;
  lastSyncedAt: string | null;
  serverConfigured: boolean;
  syncNow: () => Promise<void>;
  joinSync: (code: string) => Promise<void>;
}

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
  sync: SyncInfo;
}

const AppContext = createContext<AppContextValue | null>(null);
const SYNC_DIRTY_KEY = 'foodkard.sync.dirty.v2';

function readDirty(): boolean {
  try {
    return localStorage.getItem(SYNC_DIRTY_KEY) === '1';
  } catch {
    return false;
  }
}

function writeDirty(value: boolean): void {
  try {
    if (value) localStorage.setItem(SYNC_DIRTY_KEY, '1');
    else localStorage.removeItem(SYNC_DIRTY_KEY);
  } catch {
    // ignore
  }
}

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
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('checking');
  const [syncMessage, setSyncMessage] = useState('正在连接服务端…');
  const [syncCode, setSyncCodeState] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [serverConfigured, setServerConfigured] = useState(false);
  const [syncReady, setSyncReady] = useState(false);

  const dataRef = useRef(data);
  const lastSyncedJson = useRef<string | null>(null);
  const saveChain = useRef<Promise<void>>(Promise.resolve());
  const epochRef = useRef(0);
  const joiningRef = useRef(false);

  useEffect(() => {
    dataRef.current = data;
    saveData(data);
  }, [data]);

  const applyRemote = useCallback(
    (remoteData: AppData, updatedAt: string | null, code?: string) => {
      const json = JSON.stringify(remoteData);
      lastSyncedJson.current = json;
      dataRef.current = remoteData;
      setData(remoteData);
      if (code) setSyncCodeState(code);
      setLastSyncedAt(updatedAt);
      writeDirty(false);
    },
    [],
  );

  const pushSnapshot = useCallback(
    (snapshot: AppData, options: { replace?: boolean } = {}, epoch = epochRef.current) => {
      let failure: Error | null = null;
      saveChain.current = saveChain.current.then(async () => {
        if (epoch !== epochRef.current) return;
        try {
          const saved = await saveRemoteData(snapshot, options);
          if (epoch !== epochRef.current) return;
          const mergedJson = JSON.stringify(saved.data);
          const currentJson = JSON.stringify(dataRef.current);
          const snapshotJson = JSON.stringify(snapshot);
          lastSyncedJson.current = mergedJson;
          if (currentJson === snapshotJson) {
            dataRef.current = saved.data;
            setData(saved.data);
            writeDirty(false);
          }
          setLastSyncedAt(saved.updatedAt);
          setSyncStatus('synced');
          setSyncMessage('本机与服务端一致');
        } catch (error) {
          failure = error instanceof Error ? error : new Error('同步失败');
          setSyncStatus('error');
          setSyncMessage(failure.message);
          writeDirty(true);
        }
      });
      return saveChain.current.then(() => {
        if (failure) throw failure;
      });
    },
    [],
  );

  const bootstrap = useCallback(async () => {
    setSyncStatus('checking');
    setSyncMessage('正在连接服务端…');
    let serverUrl = '';
    try {
      serverUrl = await getServerUrl();
    } catch {
      serverUrl = '';
    }
    const configured = Boolean(serverUrl) || !Capacitor.isNativePlatform();
    setServerConfigured(configured);
    if (!configured) {
      setSyncReady(true);
      setSyncStatus('local');
      setSyncMessage('未配置服务端，数据仅保存在本机');
      return;
    }

    try {
      const session = await ensureManagedSession();
      setSyncCodeState(session.syncCode || (await getSyncCode()) || '');
      const remote = await loadRemoteData();
      if (remote.data && !readDirty()) {
        applyRemote(remote.data, remote.updatedAt, remote.syncCode);
        setSyncStatus('synced');
        setSyncMessage('已从服务端加载');
      } else {
        const saved = await saveRemoteData(dataRef.current);
        applyRemote(saved.data, saved.updatedAt, remote.syncCode || session.syncCode);
        setSyncStatus('synced');
        setSyncMessage('本机数据已上传');
      }
    } catch (error) {
      setSyncStatus('error');
      setSyncMessage(error instanceof Error ? error.message : '无法连接同步服务');
    } finally {
      setSyncReady(true);
    }
  }, [applyRemote]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (!syncReady || joiningRef.current) return;
    const json = JSON.stringify(data);
    if (json === lastSyncedJson.current) return;
    writeDirty(true);
    if (!serverConfigured) {
      setSyncStatus('local');
      setSyncMessage('未配置服务端，数据仅保存在本机');
      return;
    }
    setSyncStatus('syncing');
    setSyncMessage('正在同步…');
    const timer = window.setTimeout(() => {
      void pushSnapshot(dataRef.current).catch(() => undefined);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [data, serverConfigured, syncReady, pushSnapshot]);

  const syncNow = useCallback(async () => {
    if (joiningRef.current) return;
    let serverUrl = '';
    try {
      serverUrl = await getServerUrl();
    } catch {
      serverUrl = '';
    }
    const configured = Boolean(serverUrl) || !Capacitor.isNativePlatform();
    setServerConfigured(configured);
    if (!configured) {
      setSyncStatus('local');
      setSyncMessage('未配置服务端，数据仅保存在本机');
      throw new Error('尚未配置服务端地址');
    }
    setSyncStatus('syncing');
    setSyncMessage('正在同步…');
    try {
      const session = await ensureManagedSession();
      setSyncCodeState(session.syncCode || (await getSyncCode()) || '');
      // 本机没有未上传的修改、且已经同步过时，先拉取服务端，确保能拿到其他设备的新数据。
      if (!readDirty() && lastSyncedJson.current !== null) {
        const remote = await loadRemoteData();
        if (remote.data) {
          applyRemote(remote.data, remote.updatedAt, remote.syncCode || session.syncCode);
          setSyncStatus('synced');
          setSyncMessage('已从服务端更新');
          return;
        }
      }
      await pushSnapshot(dataRef.current);
    } catch (error) {
      setSyncStatus('error');
      setSyncMessage(error instanceof Error ? error.message : '同步失败');
      throw error instanceof Error ? error : new Error('同步失败');
    }
  }, [applyRemote, pushSnapshot]);

  useEffect(() => {
    if (!syncReady) return;
    let disposed = false;
    let remove: () => void = () => undefined;
    if (Capacitor.isNativePlatform()) {
      void CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) void syncNow().catch(() => undefined);
      }).then((handle) => {
        if (disposed) handle.remove();
        else remove = () => handle.remove();
      });
    } else {
      const onVisibility = () => {
        if (document.visibilityState === 'visible') void syncNow().catch(() => undefined);
      };
      document.addEventListener('visibilitychange', onVisibility);
      remove = () => document.removeEventListener('visibilitychange', onVisibility);
    }
    return () => {
      disposed = true;
      remove();
    };
  }, [syncReady, syncNow]);

  const joinSync = useCallback(
    async (code: string) => {
      if (joiningRef.current) return;
      joiningRef.current = true;
      epochRef.current += 1;
      setSyncStatus('syncing');
      setSyncMessage('正在加入同步…');
      try {
        const session = await joinWithSyncCode(code);
        setSyncCodeState(session.syncCode || '');
        const remote = await loadRemoteData();
        if (remote.data) {
          applyRemote(remote.data, remote.updatedAt, remote.syncCode);
        } else {
          const saved = await saveRemoteData(dataRef.current);
          applyRemote(saved.data, saved.updatedAt, session.syncCode);
        }
        setServerConfigured(true);
        setSyncStatus('synced');
        setSyncMessage('同步码已加入');
      } catch (error) {
        setSyncStatus('error');
        setSyncMessage(error instanceof Error ? error.message : '加入同步失败');
        throw error;
      } finally {
        joiningRef.current = false;
      }
    },
    [applyRemote],
  );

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

  const sync: SyncInfo = {
    status: syncStatus,
    message: syncMessage,
    code: syncCode,
    lastSyncedAt,
    serverConfigured,
    syncNow,
    joinSync,
  };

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
    sync,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp 必须在 AppProvider 内使用');
  return context;
}
