import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { MealKey, Profile } from './types';
import { useApp } from './store/AppContext';
import { useToast } from './components/Toast';
import { BottomNav, type TabKey } from './components/BottomNav';
import { Home } from './pages/Home';
import { Trends } from './pages/Trends';
import { Library } from './pages/Library';
import { Profile as ProfilePage } from './pages/Profile';
import { AddFoodSheet } from './components/AddFoodSheet';
import { EditEntrySheet } from './components/EditEntrySheet';
import { WeightSheet } from './components/WeightSheet';
import { AISheet } from './components/AISheet';
import { AIConfigSheet } from './components/AIConfigSheet';
import { SyncSheet } from './components/SyncSheet';
import { Onboarding } from './components/Onboarding';
import { currentMealByHour } from './lib/nutrition';
import { todayISO } from './lib/date';

interface FoodSheetState {
  open: boolean;
  date: string;
  meal: MealKey;
  foodId?: string | null;
}

export default function App() {
  const { data, completeOnboarding, updateProfile } = useApp();
  const { show } = useToast();
  const [tab, setTab] = useState<TabKey>('home');
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [foodSheet, setFoodSheet] = useState<FoodSheetState>({
    open: false,
    date: todayISO(),
    meal: currentMealByHour(),
  });
  const [entryId, setEntryId] = useState<string | null>(null);
  const [weightOpen, setWeightOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiDate, setAiDate] = useState(todayISO());
  const [aiMeal, setAiMeal] = useState<MealKey>(currentMealByHour());
  const [aiConfigOpen, setAiConfigOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [configVersion, setConfigVersion] = useState(0);
  const [editingPlan, setEditingPlan] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [tab]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    StatusBar.setOverlaysWebView({ overlay: false }).catch(() => undefined);
    StatusBar.setBackgroundColor({ color: '#f3f6f1' }).catch(() => undefined);
    StatusBar.setStyle({ style: Style.Dark }).catch(() => undefined);
    SplashScreen.hide().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let disposed = false;
    let remove: (() => void) | undefined;
    CapApp.addListener('backButton', () => {
      if (aiConfigOpen) {
        setAiConfigOpen(false);
      } else if (syncOpen) {
        setSyncOpen(false);
      } else if (aiOpen) {
        setAiOpen(false);
      } else if (foodSheet.open) {
        setFoodSheet((previous) => ({ ...previous, open: false }));
      } else if (entryId) {
        setEntryId(null);
      } else if (weightOpen) {
        setWeightOpen(false);
      } else if (editingPlan) {
        setEditingPlan(false);
      } else if (tab !== 'home') {
        setTab('home');
      } else {
        CapApp.exitApp();
      }
    }).then((handle) => {
      if (disposed) {
        handle.remove();
      } else {
        remove = () => handle.remove();
      }
    });
    return () => {
      disposed = true;
      remove?.();
    };
  }, [aiConfigOpen, syncOpen, aiOpen, foodSheet.open, entryId, weightOpen, editingPlan, tab]);

  function hapticTap() {
    if (!Capacitor.isNativePlatform()) return;
    Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);
  }

  function changeTab(next: TabKey) {
    if (next === tab) return;
    hapticTap();
    setTab(next);
  }

  function openAI(meal?: MealKey) {
    hapticTap();
    setAiMeal(meal ?? currentMealByHour());
    setAiDate(tab === 'home' ? selectedDate : todayISO());
    setAiOpen(true);
  }

  function openFood(meal: MealKey, date: string, foodId?: string | null) {
    setFoodSheet({ open: true, date, meal, foodId: foodId ?? null });
  }

  function openConfig() {
    setAiConfigOpen(true);
  }

  function finishOnboarding(profile: Profile) {
    if (data.onboarded) {
      updateProfile(profile);
      show('方案已更新', 'success');
    } else {
      completeOnboarding(profile);
      show(`欢迎你，${profile.name}。从记录第一餐开始吧。`, 'success');
    }
    setEditingPlan(false);
    setTab('home');
    setSelectedDate(todayISO());
  }

  const showOnboarding = !data.onboarded || editingPlan;

  return (
    <div className="stage">
      <div className="stage-deco stage-deco-a" aria-hidden="true" />
      <div className="stage-deco stage-deco-b" aria-hidden="true" />
      <div className="app-frame">
        <main className="app-main" ref={mainRef}>
          {tab === 'home' && (
            <Home
              date={selectedDate}
              onDateChange={setSelectedDate}
              onOpenAI={() => openAI()}
              onAddFood={(meal) => openFood(meal, selectedDate)}
              onEditEntry={setEntryId}
              onOpenWeight={() => setWeightOpen(true)}
              onGoProfile={() => changeTab('profile')}
              onEditPlan={() => setEditingPlan(true)}
            />
          )}
          {tab === 'trends' && (
            <Trends
              onOpenWeight={() => setWeightOpen(true)}
              onGoHome={() => changeTab('home')}
            />
          )}
          {tab === 'library' && (
            <Library onPickFood={(foodId) => openFood(currentMealByHour(), todayISO(), foodId)} />
          )}
          {tab === 'profile' && (
            <ProfilePage
              configVersion={configVersion}
              onEditPlan={() => setEditingPlan(true)}
              onOpenAIConfig={openConfig}
              onOpenWeight={() => setWeightOpen(true)}
              onOpenSync={() => setSyncOpen(true)}
              onGoHome={() => changeTab('home')}
            />
          )}
        </main>

        <BottomNav active={tab} onChange={changeTab} onOpenAI={() => openAI()} />

        <AddFoodSheet
          open={foodSheet.open}
          date={foodSheet.date}
          initialMeal={foodSheet.meal}
          initialFoodId={foodSheet.foodId}
          onClose={() => setFoodSheet((previous) => ({ ...previous, open: false }))}
        />

        <EditEntrySheet entryId={entryId} onClose={() => setEntryId(null)} />

        <WeightSheet
          open={weightOpen}
          initialDate={selectedDate}
          onClose={() => setWeightOpen(false)}
        />

        <AISheet
          open={aiOpen}
          date={aiDate}
          initialMeal={aiMeal}
          configVersion={configVersion}
          onClose={() => setAiOpen(false)}
          onOpenConfig={openConfig}
        />

        <AIConfigSheet
          open={aiConfigOpen}
          onClose={() => setAiConfigOpen(false)}
          onSaved={() => setConfigVersion((value) => value + 1)}
        />

        <SyncSheet open={syncOpen} onClose={() => setSyncOpen(false)} />

        {showOnboarding && (
          <Onboarding
            mode={data.onboarded ? 'edit' : 'create'}
            onComplete={finishOnboarding}
            onCancel={data.onboarded ? () => setEditingPlan(false) : undefined}
          />
        )}
      </div>
      <p className="stage-footnote">好好吃饭 · 为手机而生</p>
    </div>
  );
}
