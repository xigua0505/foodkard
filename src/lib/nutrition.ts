import type { ActivityKey, Entry, Food, GoalType, Macro, Plan, Profile, WeightEntry, MealKey } from '../types';
import { addDays, daysBetween, todayISO } from './date';

export const ACTIVITY_META: Record<ActivityKey, { label: string; short: string; factor: number; hint: string }> = {
  sedentary: { label: '久坐少动', short: '久坐', factor: 1.2, hint: '办公室工作，几乎不运动' },
  light: { label: '轻度活动', short: '轻活动', factor: 1.375, hint: '每周运动 1–3 次' },
  moderate: { label: '中度活动', short: '中活动', factor: 1.55, hint: '每周运动 3–5 次' },
  active: { label: '高度活动', short: '高活动', factor: 1.725, hint: '每周运动 6–7 次或体力工作' },
};

export const GOAL_META: Record<GoalType, { label: string; emoji: string; hint: string }> = {
  lose: { label: '减脂', emoji: '🌱', hint: '温和热量缺口，稳稳变轻' },
  recomp: { label: '减脂+增肌', emoji: '🔥', hint: '适度缺口 + 高蛋白，减脂同时尽量保留/增加肌肉' },
  gain: { label: '增肌', emoji: '💪', hint: '小幅热量盈余，给肌肉生长空间' },
  maintain: { label: '保持', emoji: '⚖️', hint: '维持当前体重，吃得更均衡' },
};

export const MEAL_META: Record<MealKey, { label: string; emoji: string; color: string; soft: string; ratio: number; time: string }> = {
  breakfast: { label: '早餐', emoji: '🍳', color: '#f59e0b', soft: '#fff7e6', ratio: 0.3, time: '06:00–10:00' },
  lunch: { label: '午餐', emoji: '🍱', color: '#f97316', soft: '#fff3e8', ratio: 0.4, time: '11:00–14:00' },
  dinner: { label: '晚餐', emoji: '🥗', color: '#34a06b', soft: '#eaf7ef', ratio: 0.3, time: '17:00–20:00' },
  snack: { label: '加餐', emoji: '🍎', color: '#e26a9a', soft: '#fdf0f5', ratio: 0.1, time: '全天' },
};

export const MEAL_ORDER: MealKey[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export function currentMealByHour(hour = new Date().getHours()): MealKey {
  if (hour < 10) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snack';
}

export function calcBmr(sex: Profile['sex'], weightKg: number, heightCm: number, age: number): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return base + (sex === 'male' ? 5 : -161);
}

export function latestWeight(weights: WeightEntry[], fallback: number): number {
  if (!weights.length) return fallback;
  const latest = [...weights].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1))[0];
  return latest.kg;
}

export function calcPlan(profile: Profile, currentWeight: number): Plan {
  const bmr = calcBmr(profile.sex, currentWeight, profile.heightCm, profile.age);
  const tdee = bmr * ACTIVITY_META[profile.activity].factor;
  const heightM = profile.heightCm / 100;
  const bmi = heightM > 0 ? currentWeight / (heightM * heightM) : 0;

  let dailyKcal = tdee;
  const remaining = Math.abs(currentWeight - profile.targetWeightKg);

  // 有目标日期时，按“剩余体重差 / 剩余时间”反推每周节奏；
  // 没有目标日期时沿用已保存的每周节奏。
  let plannedPace = profile.weeklyPaceKg;
  if (
    (profile.goal === 'lose' || profile.goal === 'gain' || profile.goal === 'recomp') &&
    profile.targetDate &&
    remaining > 0.05
  ) {
    const daysLeft = daysBetween(todayISO(), profile.targetDate);
    if (daysLeft > 0) plannedPace = remaining / (daysLeft / 7);
  }

  // 热量差由目标体重、当前体重和达成周期反推出的每周节奏计算；
  // 这里只保留安全上限，避免小体重用户缺口过猛，或增肌阶段盈余过大。
  if (profile.goal === 'lose') {
    const desired = (plannedPace * 7700) / 7;
    dailyKcal = tdee - Math.min(desired, tdee * 0.3, 750);
  } else if (profile.goal === 'gain') {
    const desired = (plannedPace * 7700) / 7;
    dailyKcal = tdee + Math.min(desired, tdee * 0.2, 500);
  } else if (profile.goal === 'recomp') {
    // 减脂+增肌用适度缺口：体脂偏高时允许更大的缺口，
    // 体脂正常时收紧上限，优先保证训练恢复和肌肉增长。
    const cap = bmi >= 24 ? Math.min(tdee * 0.25, 600) : Math.min(tdee * 0.12, 300);
    const desired = plannedPace > 0 ? (plannedPace * 7700) / 7 : cap;
    dailyKcal = tdee - Math.min(desired, cap);
  }

  const floor = profile.sex === 'male' ? 1500 : 1200;
  dailyKcal = Math.max(floor, Math.round(dailyKcal / 10) * 10);
  const weeklyDelta = ((dailyKcal - tdee) * 7) / 7700;

  // 蛋白质按体重计算，同时不超过每日热量的 35%，避免高体重用户蛋白质预算过高。
  const proteinFactor =
    profile.goal === 'recomp' ? 2 : profile.goal === 'lose' ? 1.8 : profile.goal === 'gain' ? 1.8 : 1.5;
  const proteinCap = (dailyKcal * 0.35) / 4;
  const protein = Math.max(
    60,
    Math.min(Math.round(currentWeight * proteinFactor), Math.round(proteinCap)),
  );

  const fatRatio = profile.goal === 'recomp' ? 0.25 : 0.28;
  let fat = Math.max(35, Math.round((dailyKcal * fatRatio) / 9));
  let carbs = Math.round((dailyKcal - protein * 4 - fat * 9) / 4);
  if (carbs < 60) {
    const room = dailyKcal - protein * 4 - 60 * 4;
    fat = Math.max(30, Math.floor(room / 9));
    carbs = Math.max(60, Math.round((dailyKcal - protein * 4 - fat * 9) / 4));
  }
  const fiber = profile.sex === 'male' ? 30 : 25;

  let goalDate: string | null = null;
  const movingTowardGoal =
    (profile.goal === 'lose' && weeklyDelta < -0.01) ||
    (profile.goal === 'gain' && weeklyDelta > 0.01) ||
    (profile.goal === 'recomp' && weeklyDelta < -0.01);
  if (movingTowardGoal && remaining > 0.05) {
    const targetDateInFuture =
      !!profile.targetDate && daysBetween(todayISO(), profile.targetDate) > 0;
    const onSchedule =
      targetDateInFuture &&
      plannedPace > 0 &&
      Math.abs(weeklyDelta) >= plannedPace * 0.98;
    if (onSchedule && profile.targetDate) {
      goalDate = profile.targetDate;
    } else {
      const weeks = Math.ceil(remaining / Math.abs(weeklyDelta));
      goalDate = addDays(todayISO(), weeks * 7);
    }
  }

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    dailyKcal,
    protein,
    carbs,
    fat,
    fiber,
    weeklyDelta,
    calorieDelta: Math.round(dailyKcal - tdee),
    goalDate,
  };
}

export function goalProgress(
  start: number,
  current: number,
  target: number,
  goal: GoalType,
): number {
  if (goal === 'maintain') return 100;
  const total = target - start;
  if (Math.abs(total) < 0.01) return 100;
  return clamp(((current - start) / total) * 100, 0, 100);
}

/** 按身高和 BMI 估算体重；身高不在合理范围时返回 0。 */
function weightAtBmi(heightCm: number, bmi: number): number {
  if (!Number.isFinite(heightCm) || heightCm < 120 || heightCm > 220) return 0;
  const heightM = heightCm / 100;
  return bmi * heightM * heightM;
}

/** 根据当前体重、身高和目标类型生成一个有挑战但健康的默认目标体重。 */
export function defaultTargetWeight(goal: GoalType, baseWeight: number, heightCm = 0): number {
  const base = Number.isFinite(baseWeight) && baseWeight > 0 ? baseWeight : 60;
  let raw = base;

  if (goal === 'lose') {
    // 减脂以 BMI 22（健康范围中段）作为长期目标；如果已经接近健康体重，
    // 至少给出 5% 的减重空间，避免目标只有一两公斤、显得过于保守。
    const healthy = weightAtBmi(heightCm, 22);
    const atLeast = base - Math.max(2, base * 0.05);
    raw = healthy > 0 ? Math.min(healthy, atLeast) : base * 0.88;
    // 不把目标设到健康 BMI 下限以下。
    const healthyFloor = weightAtBmi(heightCm, 18.5);
    if (healthyFloor > 0) raw = Math.max(raw, healthyFloor);
    raw = Math.min(raw, base - 0.5);
  } else if (goal === 'recomp') {
    // 减脂+增肌的体重只是参考，给 5% 的体脂改善方向。
    raw = base - Math.max(2, base * 0.05);
  } else if (goal === 'gain') {
    // 增肌至少 +3kg，体重较大时按 5% 给出更有挑战的目标。
    raw = base + Math.max(3, base * 0.05);
    const healthyFloor = weightAtBmi(heightCm, 18.5);
    if (healthyFloor > raw) raw = healthyFloor;
  }

  return Math.min(300, Math.max(25, round1(raw)));
}

/**
 * 根据目标差距生成默认达成周期（周）。
 * 已有每周节奏时沿用；否则用约 0.75% 体重/周作为默认强度。
 */
export function defaultPeriodWeeks(
  currentWeight: number,
  targetWeight: number,
  weeklyPaceKg = 0,
): number {
  const current =
    Number.isFinite(currentWeight) && currentWeight > 0 ? currentWeight : 60;
  const target = Number.isFinite(targetWeight) && targetWeight > 0 ? targetWeight : current;
  const gap = Math.abs(target - current);
  if (gap < 0.1) return 0;
  const pace =
    weeklyPaceKg > 0.01 ? weeklyPaceKg : Math.max(0.2, current * 0.0075);
  return Math.min(104, Math.max(1, Math.ceil(gap / pace)));
}

export function sumEntries(entries: Entry[]): Macro {
  return entries.reduce(
    (sum, entry) => ({
      kcal: sum.kcal + entry.kcal,
      protein: sum.protein + entry.protein,
      carbs: sum.carbs + entry.carbs,
      fat: sum.fat + entry.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

export function macroFromPer100g(per100g: Macro, grams: number): Macro {
  const ratio = grams / 100;
  return {
    kcal: Math.round(per100g.kcal * ratio),
    protein: round1(per100g.protein * ratio),
    carbs: round1(per100g.carbs * ratio),
    fat: round1(per100g.fat * ratio),
  };
}

export function foodToEntryInput(food: Food, grams: number, meal: MealKey, date: string) {
  const macro = macroFromPer100g(food.per100g, grams);
  return {
    foodId: food.id,
    name: food.name,
    emoji: food.emoji,
    grams: Math.round(grams),
    meal,
    date,
    source: 'db' as const,
    ...macro,
  };
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function bmiOf(weightKg: number, heightCm: number): number {
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

export function bmiLabel(bmi: number): string {
  if (bmi < 18.5) return '偏瘦';
  if (bmi < 24) return '正常';
  if (bmi < 28) return '微胖';
  return '偏胖';
}

export function proteinKcal(protein: number): number {
  return protein * 4;
}

export function carbsKcal(carbs: number): number {
  return carbs * 4;
}

export function fatKcal(fat: number): number {
  return fat * 9;
}

export function targetForMeal(kcal: number, meal: MealKey): number {
  return Math.round(kcal * MEAL_META[meal].ratio);
}

export function formatKcal(value: number): string {
  return Math.round(value).toLocaleString('zh-CN');
}

export function progressOf(value: number, target: number): number {
  if (target <= 0) return 0;
  return clamp(value / target, 0, 1);
}
