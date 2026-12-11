import type { Entry, Food, MealKey, Profile, WeightEntry } from '../types';
import { FOODS, FOOD_MAP } from '../data/foods';
import { addDays, todayISO } from './date';
import { macroFromPer100g } from './nutrition';
import { uid } from './storage';

/** 简单可复现的伪随机数，保证每次载入演示数据的节奏相近 */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const BREAKFAST_POOL: Array<Array<[string, number]>> = [
  [['oats', 40], ['whole-milk', 250], ['egg', 50], ['blueberry', 60]],
  [['wholewheat-bread', 70], ['egg', 100], ['americano', 350]],
  [['yogurt', 135], ['banana', 100], ['mixed-nuts', 20]],
  [['congee', 300], ['egg', 50], ['cucumber', 100]],
  [['sweet-potato', 200], ['whole-milk', 250], ['egg', 50]],
];

const LUNCH_POOL: Array<Array<[string, number]>> = [
  [['rice', 180], ['chicken-breast', 130], ['broccoli', 150]],
  [['beef-noodle', 450], ['cucumber', 100]],
  [['chicken-salad', 300], ['wholewheat-bread', 35]],
  [['rice', 150], ['tomato-egg', 250], ['stir-fry-vegetables', 150]],
  [['sushi', 180], ['edamame', 100]],
  [['dumplings', 200], ['stir-fry-vegetables', 150]],
  [['mixed-grain-rice', 180], ['braised-beef', 80], ['spinach', 150]],
];

const DINNER_POOL: Array<Array<[string, number]>> = [
  [['sweet-potato', 180], ['salmon', 120], ['asparagus', 120]],
  [['brown-rice', 150], ['mapo-tofu', 200], ['stir-fry-vegetables', 200]],
  [['quinoa', 150], ['shrimp', 120], ['broccoli', 150]],
  [['pumpkin', 200], ['chicken-thigh', 120], ['lettuce', 100]],
  [['soba', 220], ['egg', 50], ['spinach', 100]],
  [['rice', 120], ['steamed-fish', 200], ['winter-melon', 200]],
  [['congee', 300], ['tomato-egg', 200]],
];

const SNACK_POOL: Array<Array<[string, number]>> = [
  [['apple', 180]],
  [['greek-yogurt', 100], ['blueberry', 50]],
  [['latte', 350]],
  [['protein-bar', 60]],
  [['milk-tea', 500]],
  [['orange', 150]],
  [['mixed-nuts', 25]],
];

const MEALS: Array<{ key: MealKey; pool: Array<Array<[string, number]>> }> = [
  { key: 'breakfast', pool: BREAKFAST_POOL },
  { key: 'lunch', pool: LUNCH_POOL },
  { key: 'dinner', pool: DINNER_POOL },
  { key: 'snack', pool: SNACK_POOL },
];

function makeEntry(food: Food, grams: number, meal: MealKey, date: string, scale: number): Entry {
  const adjusted = Math.max(10, Math.round((grams * scale) / 5) * 5);
  const macro = macroFromPer100g(food.per100g, adjusted);
  return {
    id: uid(),
    date,
    meal,
    name: food.name,
    emoji: food.emoji,
    grams: adjusted,
    source: 'db',
    foodId: food.id,
    createdAt: Date.now(),
    ...macro,
  };
}

export function createDemoRecords(profile: Profile): { entries: Entry[]; weights: WeightEntry[] } {
  const rand = seeded(20261210);
  const today = todayISO();
  const entries: Entry[] = [];
  const weights: WeightEntry[] = [];
  const days = 14;

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = addDays(today, -offset);
    const dailyScale = 0.86 + rand() * 0.3;
    const mealCount = offset % 7 === 3 ? 3 : 4;

    for (let index = 0; index < mealCount; index += 1) {
      const meal = MEALS[index];
      const combo = meal.pool[Math.floor(rand() * meal.pool.length)];
      for (const [foodId, grams] of combo) {
        // 偶尔漏记加餐，让趋势更真实
        if (meal.key === 'snack' && rand() < 0.25) continue;
        const food = FOOD_MAP.get(foodId);
        if (!food) continue;
        entries.push(makeEntry(food, grams, meal.key, date, dailyScale));
      }
    }

    if (offset % 2 === 0) {
      const progress = (days - 1 - offset) / (days - 1);
      const noise = (rand() - 0.5) * 0.35;
      const kg = profile.startWeightKg + 1.1 - progress * 1.1 + noise;
      weights.push({
        id: uid(),
        date,
        kg: Math.round(kg * 10) / 10,
        createdAt: Date.now() - offset * 86400000,
      });
    }
  }

  // 确保今天有一条体重，便于首页展示
  if (!weights.some((item) => item.date === today)) {
    weights.push({
      id: uid(),
      date: today,
      kg: profile.startWeightKg,
      createdAt: Date.now(),
    });
  }

  // 补充几笔更早的体重数据，让 30 天趋势更有内容
  for (let offset = 16; offset <= 30; offset += 2) {
    weights.push({
      id: uid(),
      date: addDays(today, -offset),
      kg: Math.round((profile.startWeightKg + 1.1 + offset * 0.025 + (rand() - 0.5) * 0.2) * 10) / 10,
      createdAt: Date.now() - offset * 86400000,
    });
  }

  // 演示数据里也放一些喜欢的食物引用，方便未来扩展
  void FOODS;
  return { entries, weights };
}
