import type { AiResult } from '../types';

const DEMO_SETS: AiResult[] = [
  {
    summary: '一份高蛋白减脂餐',
    items: [
      {
        name: '香煎鸡胸肉', emoji: '🍗', grams: 150,
        per100g: { kcal: 165, protein: 31, carbs: 0, fat: 3.6 }, confidence: 0.93,
      },
      {
        name: '糙米饭', emoji: '🍚', grams: 180,
        per100g: { kcal: 111, protein: 2.6, carbs: 23, fat: 0.9 }, confidence: 0.88,
      },
      {
        name: '清炒西兰花', emoji: '🥦', grams: 120,
        per100g: { kcal: 45, protein: 2.8, carbs: 6.6, fat: 1.8 }, confidence: 0.84,
      },
      {
        name: '溏心蛋', emoji: '🥚', grams: 50,
        per100g: { kcal: 144, protein: 13.3, carbs: 2.8, fat: 8.8 }, confidence: 0.79,
      },
    ],
    notes: '演示识别结果：这顿约含 39g 蛋白质，很适合作为训练后的正餐。配置视觉大模型后即可识别你的真实照片。',
    demo: true,
  },
  {
    summary: '一碗热乎的番茄牛肉面',
    items: [
      {
        name: '番茄牛肉面', emoji: '🍜', grams: 480,
        per100g: { kcal: 112, protein: 6.2, carbs: 17.5, fat: 2.6 }, confidence: 0.9,
      },
      {
        name: '凉拌黄瓜', emoji: '🥒', grams: 100,
        per100g: { kcal: 22, protein: 0.7, carbs: 4.2, fat: 0.5 }, confidence: 0.81,
      },
      {
        name: '无糖豆浆', emoji: '🥛', grams: 250,
        per100g: { kcal: 31, protein: 3, carbs: 1.2, fat: 1.6 }, confidence: 0.76,
      },
    ],
    notes: '演示识别结果：面食为主的一餐，碳水较多，晚餐可以多补充一些蛋白质和蔬菜。',
    demo: true,
  },
  {
    summary: '轻盈的三文鱼能量碗',
    items: [
      {
        name: '三文鱼沙拉', emoji: '🥗', grams: 280,
        per100g: { kcal: 118, protein: 9.5, carbs: 5, fat: 6.5 }, confidence: 0.91,
      },
      {
        name: '牛油果', emoji: '🥑', grams: 70,
        per100g: { kcal: 160, protein: 2, carbs: 8.5, fat: 14.7 }, confidence: 0.86,
      },
      {
        name: '全麦面包', emoji: '🍞', grams: 70,
        per100g: { kcal: 246, protein: 9, carbs: 43, fat: 3.5 }, confidence: 0.8,
      },
      {
        name: '美式咖啡', emoji: '☕', grams: 350,
        per100g: { kcal: 2, protein: 0.1, carbs: 0, fat: 0 }, confidence: 0.88,
      },
    ],
    notes: '演示识别结果：优质脂肪搭配高纤维碳水，饱腹感很好。',
    demo: true,
  },
];

export function mockRecognizeFood(): AiResult {
  const index = Math.floor(Math.random() * DEMO_SETS.length);
  return JSON.parse(JSON.stringify(DEMO_SETS[index])) as AiResult;
}
