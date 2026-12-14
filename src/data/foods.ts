import type { Food, FoodCategory } from '../types';

/**
 * 常见食物营养库。
 * 热量与三大营养素均按「每 100g 可食部分」估算，份量为常见中式份量。
 * 数据为参考值，不同品牌、烹饪方式会存在差异。
 */
export const FOODS: Food[] = [
  // ── 主食 ─────────────────────────────────────────────
  {
    id: 'rice', name: '白米饭', emoji: '🍚', category: '主食', aliases: ['米饭', '白饭', '大米饭'],
    per100g: { kcal: 116, protein: 2.6, carbs: 25.9, fat: 0.3 },
    servings: [{ label: '小碗', grams: 130 }, { label: '一碗', grams: 200 }, { label: '大碗', grams: 300 }],
    defaultServing: 1, tags: ['主食'],
  },
  {
    id: 'brown-rice', name: '糙米饭', emoji: '🍚', category: '主食', aliases: ['糙米', '杂粮饭'],
    per100g: { kcal: 111, protein: 2.6, carbs: 23, fat: 0.9 },
    servings: [{ label: '小碗', grams: 130 }, { label: '一碗', grams: 200 }, { label: '大碗', grams: 300 }],
    defaultServing: 1, tags: ['高纤维', '主食'],
  },
  {
    id: 'mixed-grain-rice', name: '杂粮饭', emoji: '🍛', category: '主食',
    per100g: { kcal: 110, protein: 3, carbs: 22.5, fat: 0.8 },
    servings: [{ label: '一碗', grams: 200 }, { label: '半碗', grams: 100 }],
    defaultServing: 0, tags: ['高纤维'],
  },
  {
    id: 'congee', name: '白粥', emoji: '🥣', category: '主食', aliases: ['大米粥', '稀饭'],
    per100g: { kcal: 46, protein: 1.1, carbs: 9.8, fat: 0.2 },
    servings: [{ label: '一碗', grams: 300 }, { label: '小碗', grams: 200 }],
    defaultServing: 0, tags: ['低卡'],
  },
  {
    id: 'millet-congee', name: '小米粥', emoji: '🥣', category: '主食',
    per100g: { kcal: 46, protein: 1.4, carbs: 8.4, fat: 0.7 },
    servings: [{ label: '一碗', grams: 300 }, { label: '小碗', grams: 200 }],
    defaultServing: 0,
  },
  {
    id: 'mantou', name: '馒头', emoji: '⚪', category: '主食', aliases: ['白馒头'],
    per100g: { kcal: 223, protein: 7, carbs: 47, fat: 1.1 },
    servings: [{ label: '一个', grams: 100 }, { label: '半个', grams: 50 }],
    defaultServing: 0, tags: ['主食'],
  },
  {
    id: 'wholewheat-mantou', name: '全麦馒头', emoji: '🟤', category: '主食',
    per100g: { kcal: 210, protein: 8, carbs: 42, fat: 1.5 },
    servings: [{ label: '一个', grams: 100 }, { label: '半个', grams: 50 }],
    defaultServing: 0, tags: ['高纤维'],
  },
  {
    id: 'wholewheat-bread', name: '全麦面包', emoji: '🍞', category: '主食', aliases: ['全麦吐司'],
    per100g: { kcal: 246, protein: 9, carbs: 43, fat: 3.5 },
    servings: [{ label: '一片', grams: 35 }, { label: '两片', grams: 70 }],
    defaultServing: 0, tags: ['高纤维'],
  },
  {
    id: 'toast', name: '吐司', emoji: '🍞', category: '主食', aliases: ['白吐司', '面包'],
    per100g: { kcal: 264, protein: 9, carbs: 49, fat: 3.2 },
    servings: [{ label: '一片', grams: 30 }, { label: '两片', grams: 60 }],
    defaultServing: 0,
  },
  {
    id: 'oats', name: '燕麦片', emoji: '🌾', category: '主食', aliases: ['燕麦', '麦片'],
    per100g: { kcal: 377, protein: 13.2, carbs: 66, fat: 6.7 },
    servings: [{ label: '一份', grams: 40 }, { label: '一小碗', grams: 60 }],
    defaultServing: 0, tags: ['高纤维'],
  },
  {
    id: 'corn', name: '甜玉米', emoji: '🌽', category: '主食', aliases: ['玉米', '水煮玉米'],
    per100g: { kcal: 112, protein: 4, carbs: 22.8, fat: 1.2 },
    servings: [{ label: '一根', grams: 200 }, { label: '半根', grams: 100 }],
    defaultServing: 0, tags: ['高纤维'],
  },
  {
    id: 'sweet-potato', name: '烤红薯', emoji: '🍠', category: '主食', aliases: ['红薯', '地瓜', '紫薯'],
    per100g: { kcal: 86, protein: 1.6, carbs: 20.1, fat: 0.1 },
    servings: [{ label: '一个', grams: 200 }, { label: '半个', grams: 100 }],
    defaultServing: 0, tags: ['高纤维'],
  },
  {
    id: 'potato', name: '土豆', emoji: '🥔', category: '主食', aliases: ['马铃薯', '蒸土豆'],
    per100g: { kcal: 77, protein: 2, carbs: 17, fat: 0.2 },
    servings: [{ label: '一个', grams: 150 }, { label: '一份', grams: 100 }],
    defaultServing: 0,
  },
  {
    id: 'soba', name: '荞麦面', emoji: '🍜', category: '主食', aliases: ['荞麦面条'],
    per100g: { kcal: 99, protein: 5.1, carbs: 21.4, fat: 0.1 },
    servings: [{ label: '一碗', grams: 250 }, { label: '半碗', grams: 125 }],
    defaultServing: 0, tags: ['高纤维'],
  },
  {
    id: 'pasta', name: '意大利面', emoji: '🍝', category: '主食', aliases: ['意面', '通心粉'],
    per100g: { kcal: 158, protein: 5.8, carbs: 30.9, fat: 0.9 },
    servings: [{ label: '一份', grams: 200 }, { label: '小份', grams: 130 }],
    defaultServing: 0,
  },
  {
    id: 'dumplings', name: '猪肉白菜饺子', emoji: '🥟', category: '主食', aliases: ['饺子', '水饺'],
    per100g: { kcal: 198, protein: 7, carbs: 25, fat: 8 },
    servings: [{ label: '6个', grams: 120 }, { label: '10个', grams: 200 }, { label: '1个', grams: 20 }],
    defaultServing: 0,
  },
  {
    id: 'baozi', name: '肉包子', emoji: '🥟', category: '主食', aliases: ['包子', '鲜肉包'],
    per100g: { kcal: 227, protein: 8, carbs: 30, fat: 9 },
    servings: [{ label: '一个', grams: 100 }, { label: '两个', grams: 200 }],
    defaultServing: 0,
  },
  {
    id: 'youtiao', name: '油条', emoji: '🥖', category: '主食',
    per100g: { kcal: 388, protein: 6.9, carbs: 51, fat: 17.6 },
    servings: [{ label: '一根', grams: 70 }, { label: '两根', grams: 140 }],
    defaultServing: 0,
  },
  {
    id: 'hand-pie', name: '手抓饼', emoji: '🫓', category: '主食', aliases: ['手抓饼加蛋'],
    per100g: { kcal: 300, protein: 7, carbs: 38, fat: 13 },
    servings: [{ label: '一张', grams: 120 }, { label: '加蛋加肠', grams: 180 }],
    defaultServing: 0,
  },
  {
    id: 'rice-noodles', name: '米粉', emoji: '🍜', category: '主食', aliases: ['米线', '河粉'],
    per100g: { kcal: 109, protein: 2, carbs: 25, fat: 0.2 },
    servings: [{ label: '一碗', grams: 250 }, { label: '小碗', grams: 150 }],
    defaultServing: 0,
  },
  {
    id: 'niangao', name: '年糕', emoji: '🍡', category: '主食',
    per100g: { kcal: 154, protein: 3.3, carbs: 34.7, fat: 0.5 },
    servings: [{ label: '一份', grams: 150 }],
    defaultServing: 0,
  },
  {
    id: 'quinoa', name: '藜麦饭', emoji: '🥗', category: '主食', aliases: ['藜麦'],
    per100g: { kcal: 120, protein: 4.4, carbs: 21.3, fat: 1.9 },
    servings: [{ label: '一碗', grams: 180 }, { label: '半碗', grams: 90 }],
    defaultServing: 0, tags: ['高蛋白', '高纤维'],
  },

  // ── 肉蛋豆 ───────────────────────────────────────────
  {
    id: 'chicken-breast', name: '鸡胸肉', emoji: '🍗', category: '肉蛋', aliases: ['鸡胸', '水煮鸡胸', '煎鸡胸'],
    per100g: { kcal: 165, protein: 31, carbs: 0, fat: 3.6 },
    servings: [{ label: '一块', grams: 120 }, { label: '一份', grams: 150 }, { label: '大份', grams: 200 }],
    defaultServing: 1, tags: ['高蛋白', '低脂'],
  },
  {
    id: 'chicken-thigh', name: '去皮鸡腿肉', emoji: '🍗', category: '肉蛋', aliases: ['鸡腿', '鸡腿肉'],
    per100g: { kcal: 177, protein: 24, carbs: 0, fat: 8 },
    servings: [{ label: '一个', grams: 100 }, { label: '一份', grams: 150 }],
    defaultServing: 0, tags: ['高蛋白'],
  },
  {
    id: 'beef-lean', name: '瘦牛肉', emoji: '🥩', category: '肉蛋', aliases: ['牛肉', '牛排', '牛里脊'],
    per100g: { kcal: 250, protein: 26, carbs: 0, fat: 15 },
    servings: [{ label: '一份', grams: 100 }, { label: '大份', grams: 150 }],
    defaultServing: 0, tags: ['高蛋白'],
  },
  {
    id: 'beef-brisket', name: '牛腩', emoji: '🥩', category: '肉蛋', aliases: ['牛腩肉'],
    per100g: { kcal: 332, protein: 17, carbs: 0, fat: 29 },
    servings: [{ label: '一份', grams: 120 }],
    defaultServing: 0,
  },
  {
    id: 'pork-tenderloin', name: '猪里脊', emoji: '🥩', category: '肉蛋', aliases: ['里脊肉', '瘦肉'],
    per100g: { kcal: 187, protein: 27, carbs: 0, fat: 8 },
    servings: [{ label: '一份', grams: 100 }],
    defaultServing: 0, tags: ['高蛋白'],
  },
  {
    id: 'pork-belly', name: '五花肉', emoji: '🥓', category: '肉蛋', aliases: ['红烧肉'],
    per100g: { kcal: 395, protein: 14, carbs: 0, fat: 37 },
    servings: [{ label: '一份', grams: 80 }],
    defaultServing: 0,
  },
  {
    id: 'salmon', name: '三文鱼', emoji: '🐟', category: '肉蛋', aliases: ['鲑鱼', '三文鱼刺身'],
    per100g: { kcal: 208, protein: 20, carbs: 0, fat: 13 },
    servings: [{ label: '一份', grams: 120 }, { label: '小份', grams: 80 }],
    defaultServing: 0, tags: ['高蛋白', '优质脂肪'],
  },
  {
    id: 'cod', name: '鳕鱼', emoji: '🐟', category: '肉蛋', aliases: ['银鳕鱼'],
    per100g: { kcal: 88, protein: 20, carbs: 0, fat: 0.5 },
    servings: [{ label: '一块', grams: 150 }],
    defaultServing: 0, tags: ['高蛋白', '低脂'],
  },
  {
    id: 'shrimp', name: '虾仁', emoji: '🍤', category: '肉蛋', aliases: ['虾', '白灼虾'],
    per100g: { kcal: 99, protein: 24, carbs: 0.2, fat: 0.3 },
    servings: [{ label: '10只', grams: 100 }, { label: '一份', grams: 150 }],
    defaultServing: 0, tags: ['高蛋白', '低脂'],
  },
  {
    id: 'egg', name: '鸡蛋', emoji: '🥚', category: '肉蛋', aliases: ['水煮蛋', '煮鸡蛋', '煎蛋', '荷包蛋', '溏心蛋'],
    per100g: { kcal: 144, protein: 13.3, carbs: 2.8, fat: 8.8 },
    servings: [{ label: '一个', grams: 50 }, { label: '两个', grams: 100 }],
    defaultServing: 0, tags: ['高蛋白'],
  },
  {
    id: 'egg-white', name: '蛋白', emoji: '🥚', category: '肉蛋', aliases: ['鸡蛋清', '蛋清'],
    per100g: { kcal: 60, protein: 11.6, carbs: 3.1, fat: 0.1 },
    servings: [{ label: '一个', grams: 33 }, { label: '三个', grams: 100 }],
    defaultServing: 1, tags: ['高蛋白', '低脂'],
  },
  {
    id: 'tofu', name: '北豆腐', emoji: '🧈', category: '肉蛋', aliases: ['豆腐', '老豆腐'],
    per100g: { kcal: 98, protein: 12.2, carbs: 2, fat: 4.8 },
    servings: [{ label: '一块', grams: 100 }, { label: '一份', grams: 150 }],
    defaultServing: 0, tags: ['植物蛋白'],
  },
  {
    id: 'silken-tofu', name: '嫩豆腐', emoji: '🍮', category: '肉蛋', aliases: ['内酯豆腐', '豆腐脑'],
    per100g: { kcal: 57, protein: 5.7, carbs: 2.4, fat: 3 },
    servings: [{ label: '一块', grams: 150 }],
    defaultServing: 0, tags: ['植物蛋白'],
  },
  {
    id: 'chicken-wing', name: '鸡翅', emoji: '🍗', category: '肉蛋', aliases: ['烤鸡翅', '可乐鸡翅'],
    per100g: { kcal: 202, protein: 19, carbs: 0, fat: 14 },
    servings: [{ label: '一个', grams: 50 }, { label: '三个', grams: 150 }],
    defaultServing: 1,
  },
  {
    id: 'duck-breast', name: '鸭胸肉', emoji: '🦆', category: '肉蛋',
    per100g: { kcal: 240, protein: 19, carbs: 0, fat: 18 },
    servings: [{ label: '一份', grams: 120 }],
    defaultServing: 0,
  },
  {
    id: 'lamb', name: '瘦羊肉', emoji: '🍖', category: '肉蛋', aliases: ['羊肉', '羊肉串'],
    per100g: { kcal: 203, protein: 20, carbs: 0, fat: 13 },
    servings: [{ label: '一份', grams: 100 }, { label: '羊肉串3串', grams: 120 }],
    defaultServing: 0, tags: ['高蛋白'],
  },
  {
    id: 'bacon', name: '培根', emoji: '🥓', category: '肉蛋',
    per100g: { kcal: 417, protein: 13, carbs: 1.4, fat: 40 },
    servings: [{ label: '一片', grams: 20 }, { label: '三片', grams: 60 }],
    defaultServing: 1,
  },
  {
    id: 'sausage', name: '火腿肠', emoji: '🌭', category: '肉蛋', aliases: ['香肠'],
    per100g: { kcal: 212, protein: 14, carbs: 15, fat: 10 },
    servings: [{ label: '一根', grams: 40 }, { label: '两根', grams: 80 }],
    defaultServing: 0,
  },
  {
    id: 'braised-beef', name: '卤牛肉', emoji: '🥩', category: '肉蛋', aliases: ['酱牛肉'],
    per100g: { kcal: 200, protein: 30, carbs: 2, fat: 8 },
    servings: [{ label: '一份', grams: 80 }],
    defaultServing: 0, tags: ['高蛋白'],
  },
  {
    id: 'edamame', name: '毛豆', emoji: '🫛', category: '肉蛋', aliases: ['盐水毛豆'],
    per100g: { kcal: 131, protein: 13, carbs: 11, fat: 5 },
    servings: [{ label: '一碟', grams: 100 }],
    defaultServing: 0, tags: ['植物蛋白', '高纤维'],
  },
  {
    id: 'chickpeas', name: '鹰嘴豆', emoji: '🫘', category: '肉蛋', aliases: ['鹰嘴豆泥'],
    per100g: { kcal: 164, protein: 8.9, carbs: 27.4, fat: 2.6 },
    servings: [{ label: '一份', grams: 100 }],
    defaultServing: 0, tags: ['植物蛋白', '高纤维'],
  },

  // ── 蔬菜 ─────────────────────────────────────────────
  {
    id: 'broccoli', name: '西兰花', emoji: '🥦', category: '蔬菜', aliases: ['绿花菜'],
    per100g: { kcal: 34, protein: 2.8, carbs: 6.6, fat: 0.4 },
    servings: [{ label: '一份', grams: 150 }, { label: '一碟', grams: 100 }],
    defaultServing: 0, tags: ['低卡', '高纤维'],
  },
  {
    id: 'spinach', name: '菠菜', emoji: '🥬', category: '蔬菜', aliases: ['菠菜叶'],
    per100g: { kcal: 28, protein: 2.6, carbs: 4.5, fat: 0.3 },
    servings: [{ label: '一份', grams: 150 }],
    defaultServing: 0, tags: ['低卡'],
  },
  {
    id: 'lettuce', name: '生菜', emoji: '🥬', category: '蔬菜',
    per100g: { kcal: 15, protein: 1.4, carbs: 2.1, fat: 0.2 },
    servings: [{ label: '一份', grams: 100 }],
    defaultServing: 0, tags: ['低卡'],
  },
  {
    id: 'tomato', name: '番茄', emoji: '🍅', category: '蔬菜', aliases: ['西红柿'],
    per100g: { kcal: 18, protein: 0.9, carbs: 3.9, fat: 0.2 },
    servings: [{ label: '一个', grams: 180 }, { label: '一份', grams: 100 }],
    defaultServing: 1, tags: ['低卡'],
  },
  {
    id: 'cucumber', name: '黄瓜', emoji: '🥒', category: '蔬菜', aliases: ['青瓜', '凉拌黄瓜'],
    per100g: { kcal: 15, protein: 0.7, carbs: 3.6, fat: 0.1 },
    servings: [{ label: '一根', grams: 200 }, { label: '一份', grams: 100 }],
    defaultServing: 1, tags: ['低卡'],
  },
  {
    id: 'carrot', name: '胡萝卜', emoji: '🥕', category: '蔬菜',
    per100g: { kcal: 41, protein: 0.9, carbs: 9.6, fat: 0.2 },
    servings: [{ label: '一根', grams: 120 }],
    defaultServing: 0,
  },
  {
    id: 'mushroom', name: '香菇', emoji: '🍄', category: '蔬菜', aliases: ['蘑菇'],
    per100g: { kcal: 22, protein: 3.1, carbs: 3.3, fat: 0.3 },
    servings: [{ label: '一份', grams: 100 }],
    defaultServing: 0, tags: ['低卡'],
  },
  {
    id: 'enoki', name: '金针菇', emoji: '🍄', category: '蔬菜',
    per100g: { kcal: 32, protein: 2.4, carbs: 6, fat: 0.4 },
    servings: [{ label: '一份', grams: 100 }],
    defaultServing: 0, tags: ['低卡'],
  },
  {
    id: 'eggplant', name: '茄子', emoji: '🍆', category: '蔬菜',
    per100g: { kcal: 25, protein: 1, carbs: 5.9, fat: 0.2 },
    servings: [{ label: '一份', grams: 150 }],
    defaultServing: 0, tags: ['低卡'],
  },
  {
    id: 'green-pepper', name: '青椒', emoji: '🫑', category: '蔬菜',
    per100g: { kcal: 22, protein: 1, carbs: 5.4, fat: 0.2 },
    servings: [{ label: '一个', grams: 100 }],
    defaultServing: 0,
  },
  {
    id: 'bell-pepper', name: '彩椒', emoji: '🫑', category: '蔬菜', aliases: ['红椒', '黄椒'],
    per100g: { kcal: 26, protein: 1, carbs: 6, fat: 0.3 },
    servings: [{ label: '一个', grams: 150 }],
    defaultServing: 0,
  },
  {
    id: 'pumpkin', name: '南瓜', emoji: '🎃', category: '蔬菜', aliases: ['贝贝南瓜'],
    per100g: { kcal: 23, protein: 0.7, carbs: 5.3, fat: 0.1 },
    servings: [{ label: '一份', grams: 200 }],
    defaultServing: 0, tags: ['低卡', '高纤维'],
  },
  {
    id: 'winter-melon', name: '冬瓜', emoji: '🥒', category: '蔬菜',
    per100g: { kcal: 11, protein: 0.4, carbs: 2.6, fat: 0.2 },
    servings: [{ label: '一份', grams: 200 }],
    defaultServing: 0, tags: ['低卡'],
  },
  {
    id: 'cabbage', name: '白菜', emoji: '🥬', category: '蔬菜', aliases: ['大白菜'],
    per100g: { kcal: 17, protein: 1.5, carbs: 3.2, fat: 0.1 },
    servings: [{ label: '一份', grams: 200 }],
    defaultServing: 0, tags: ['低卡'],
  },
  {
    id: 'asparagus', name: '芦笋', emoji: '🌱', category: '蔬菜',
    per100g: { kcal: 22, protein: 2.4, carbs: 4.1, fat: 0.2 },
    servings: [{ label: '一份', grams: 120 }],
    defaultServing: 0, tags: ['低卡'],
  },
  {
    id: 'cauliflower', name: '花菜', emoji: '🥦', category: '蔬菜', aliases: ['菜花', '白花菜'],
    per100g: { kcal: 20, protein: 1.9, carbs: 4.9, fat: 0.3 },
    servings: [{ label: '一份', grams: 150 }],
    defaultServing: 0, tags: ['低卡'],
  },
  {
    id: 'bean-sprouts', name: '绿豆芽', emoji: '🌱', category: '蔬菜', aliases: ['豆芽'],
    per100g: { kcal: 16, protein: 1.7, carbs: 2.9, fat: 0.1 },
    servings: [{ label: '一份', grams: 150 }],
    defaultServing: 0, tags: ['低卡'],
  },
  {
    id: 'kelp', name: '海带', emoji: '🌿', category: '蔬菜', aliases: ['海带丝'],
    per100g: { kcal: 13, protein: 1.2, carbs: 2.1, fat: 0.1 },
    servings: [{ label: '一份', grams: 100 }],
    defaultServing: 0, tags: ['低卡'],
  },
  {
    id: 'tomato-egg', name: '番茄炒蛋', emoji: '🍳', category: '菜肴', aliases: ['西红柿炒鸡蛋'],
    per100g: { kcal: 90, protein: 4.7, carbs: 4.2, fat: 6.1 },
    servings: [{ label: '一份', grams: 250 }, { label: '半份', grams: 125 }],
    defaultServing: 0,
  },
  {
    id: 'stir-fry-vegetables', name: '清炒时蔬', emoji: '🥬', category: '蔬菜',
    per100g: { kcal: 60, protein: 2, carbs: 5, fat: 3.5 },
    servings: [{ label: '一份', grams: 200 }],
    defaultServing: 0,
  },

  // ── 水果 ─────────────────────────────────────────────
  {
    id: 'apple', name: '苹果', emoji: '🍎', category: '水果', aliases: ['红苹果'],
    per100g: { kcal: 52, protein: 0.3, carbs: 13.8, fat: 0.2 },
    servings: [{ label: '一个', grams: 180 }, { label: '半个', grams: 90 }],
    defaultServing: 0, tags: ['高纤维'],
  },
  {
    id: 'banana', name: '香蕉', emoji: '🍌', category: '水果',
    per100g: { kcal: 89, protein: 1.1, carbs: 22.8, fat: 0.3 },
    servings: [{ label: '一根', grams: 100 }, { label: '两根', grams: 200 }],
    defaultServing: 0,
  },
  {
    id: 'orange', name: '橙子', emoji: '🍊', category: '水果', aliases: ['甜橙', '脐橙'],
    per100g: { kcal: 47, protein: 0.9, carbs: 11.8, fat: 0.1 },
    servings: [{ label: '一个', grams: 150 }],
    defaultServing: 0,
  },
  {
    id: 'strawberry', name: '草莓', emoji: '🍓', category: '水果',
    per100g: { kcal: 32, protein: 0.7, carbs: 7.7, fat: 0.3 },
    servings: [{ label: '10颗', grams: 120 }, { label: '一盒', grams: 250 }],
    defaultServing: 0, tags: ['低卡'],
  },
  {
    id: 'blueberry', name: '蓝莓', emoji: '🫐', category: '水果',
    per100g: { kcal: 57, protein: 0.7, carbs: 14.5, fat: 0.3 },
    servings: [{ label: '一小盒', grams: 125 }],
    defaultServing: 0, tags: ['高纤维'],
  },
  {
    id: 'grape', name: '葡萄', emoji: '🍇', category: '水果', aliases: ['提子'],
    per100g: { kcal: 69, protein: 0.7, carbs: 18.1, fat: 0.2 },
    servings: [{ label: '一串', grams: 200 }, { label: '一小串', grams: 100 }],
    defaultServing: 1,
  },
  {
    id: 'watermelon', name: '西瓜', emoji: '🍉', category: '水果',
    per100g: { kcal: 30, protein: 0.6, carbs: 7.6, fat: 0.2 },
    servings: [{ label: '一块', grams: 300 }, { label: '半个', grams: 800 }],
    defaultServing: 0, tags: ['低卡'],
  },
  {
    id: 'kiwi', name: '猕猴桃', emoji: '🥝', category: '水果', aliases: ['奇异果'],
    per100g: { kcal: 61, protein: 1.1, carbs: 14.7, fat: 0.5 },
    servings: [{ label: '一个', grams: 80 }],
    defaultServing: 0, tags: ['高纤维'],
  },
  {
    id: 'peach', name: '桃子', emoji: '🍑', category: '水果', aliases: ['水蜜桃'],
    per100g: { kcal: 42, protein: 0.9, carbs: 10.1, fat: 0.3 },
    servings: [{ label: '一个', grams: 150 }],
    defaultServing: 0,
  },
  {
    id: 'pear', name: '梨', emoji: '🍐', category: '水果',
    per100g: { kcal: 51, protein: 0.4, carbs: 13.3, fat: 0.1 },
    servings: [{ label: '一个', grams: 200 }],
    defaultServing: 0,
  },
  {
    id: 'mango', name: '芒果', emoji: '🥭', category: '水果',
    per100g: { kcal: 60, protein: 0.8, carbs: 15, fat: 0.4 },
    servings: [{ label: '一个', grams: 200 }],
    defaultServing: 0,
  },
  {
    id: 'avocado', name: '牛油果', emoji: '🥑', category: '水果', aliases: ['鳄梨'],
    per100g: { kcal: 160, protein: 2, carbs: 8.5, fat: 14.7 },
    servings: [{ label: '半个', grams: 70 }, { label: '一个', grams: 140 }],
    defaultServing: 0, tags: ['优质脂肪'],
  },
  {
    id: 'cherry-tomato', name: '圣女果', emoji: '🍅', category: '水果', aliases: ['小番茄', '千禧果'],
    per100g: { kcal: 22, protein: 0.9, carbs: 5.8, fat: 0.2 },
    servings: [{ label: '10颗', grams: 100 }],
    defaultServing: 0, tags: ['低卡'],
  },
  {
    id: 'dragon-fruit', name: '火龙果', emoji: '🐉', category: '水果', aliases: ['红心火龙果'],
    per100g: { kcal: 51, protein: 1.1, carbs: 13.3, fat: 0.2 },
    servings: [{ label: '一个', grams: 300 }],
    defaultServing: 0, tags: ['高纤维'],
  },
  {
    id: 'durian', name: '榴莲', emoji: '🥭', category: '水果',
    per100g: { kcal: 147, protein: 1.5, carbs: 28.3, fat: 5.3 },
    servings: [{ label: '一块', grams: 100 }],
    defaultServing: 0,
  },
  {
    id: 'pineapple', name: '菠萝', emoji: '🍍', category: '水果', aliases: ['凤梨'],
    per100g: { kcal: 44, protein: 0.5, carbs: 10.8, fat: 0.1 },
    servings: [{ label: '一份', grams: 150 }],
    defaultServing: 0,
  },

  // ── 乳品 / 饮品 ──────────────────────────────────────
  {
    id: 'whole-milk', name: '全脂牛奶', emoji: '🥛', category: '乳品', aliases: ['牛奶', '纯牛奶'],
    per100g: { kcal: 65, protein: 3.2, carbs: 4.8, fat: 3.6 },
    servings: [{ label: '一杯', grams: 250 }, { label: '一盒', grams: 250 }],
    defaultServing: 0, tags: ['高蛋白'],
  },
  {
    id: 'skim-milk', name: '脱脂牛奶', emoji: '🥛', category: '乳品', aliases: ['低脂牛奶'],
    per100g: { kcal: 34, protein: 3.4, carbs: 5, fat: 0.2 },
    servings: [{ label: '一杯', grams: 250 }],
    defaultServing: 0, tags: ['高蛋白', '低脂'],
  },
  {
    id: 'yogurt', name: '无糖酸奶', emoji: '🥣', category: '乳品', aliases: ['酸奶', '原味酸奶'],
    per100g: { kcal: 70, protein: 3.2, carbs: 5, fat: 4 },
    servings: [{ label: '一盒', grams: 135 }, { label: '一杯', grams: 200 }],
    defaultServing: 0,
  },
  {
    id: 'greek-yogurt', name: '希腊酸奶', emoji: '🥣', category: '乳品', aliases: ['希腊式酸奶'],
    per100g: { kcal: 59, protein: 10.2, carbs: 3.6, fat: 0.4 },
    servings: [{ label: '一盒', grams: 100 }],
    defaultServing: 0, tags: ['高蛋白'],
  },
  {
    id: 'cheese', name: '奶酪', emoji: '🧀', category: '乳品', aliases: ['芝士', '起司'],
    per100g: { kcal: 328, protein: 25, carbs: 3.5, fat: 25 },
    servings: [{ label: '一片', grams: 20 }],
    defaultServing: 0, tags: ['高蛋白'],
  },
  {
    id: 'soy-milk', name: '无糖豆浆', emoji: '🥛', category: '饮品', aliases: ['豆浆'],
    per100g: { kcal: 31, protein: 3, carbs: 1.2, fat: 1.6 },
    servings: [{ label: '一杯', grams: 250 }],
    defaultServing: 0, tags: ['植物蛋白', '低卡'],
  },
  {
    id: 'oat-milk', name: '燕麦奶', emoji: '🥛', category: '饮品',
    per100g: { kcal: 46, protein: 1, carbs: 7, fat: 1.5 },
    servings: [{ label: '一杯', grams: 250 }],
    defaultServing: 0,
  },
  {
    id: 'latte', name: '拿铁', emoji: '☕', category: '饮品', aliases: ['拿铁咖啡', '咖啡拿铁'],
    per100g: { kcal: 55, protein: 3, carbs: 4.5, fat: 2.8 },
    servings: [{ label: '中杯', grams: 350 }, { label: '大杯', grams: 470 }],
    defaultServing: 0,
  },
  {
    id: 'milk-tea', name: '珍珠奶茶', emoji: '🧋', category: '饮品', aliases: ['奶茶', '波霸奶茶'],
    per100g: { kcal: 78, protein: 1, carbs: 12, fat: 2.5 },
    servings: [{ label: '中杯', grams: 500 }, { label: '大杯', grams: 700 }],
    defaultServing: 0, tags: ['高糖'],
  },
  {
    id: 'americano', name: '美式咖啡', emoji: '☕', category: '饮品', aliases: ['美式', '黑咖啡'],
    per100g: { kcal: 2, protein: 0.1, carbs: 0, fat: 0 },
    servings: [{ label: '一杯', grams: 350 }],
    defaultServing: 0, tags: ['低卡'],
  },
  {
    id: 'orange-juice', name: '橙汁', emoji: '🧃', category: '饮品', aliases: ['鲜榨橙汁'],
    per100g: { kcal: 45, protein: 0.7, carbs: 10.4, fat: 0.2 },
    servings: [{ label: '一杯', grams: 250 }],
    defaultServing: 0,
  },
  {
    id: 'cola', name: '可乐', emoji: '🥤', category: '饮品', aliases: ['可口可乐', '碳酸饮料'],
    per100g: { kcal: 43, protein: 0, carbs: 10.6, fat: 0 },
    servings: [{ label: '一罐', grams: 330 }, { label: '一瓶', grams: 500 }],
    defaultServing: 0, tags: ['高糖'],
  },
  {
    id: 'cola-zero', name: '零度可乐', emoji: '🥤', category: '饮品', aliases: ['无糖可乐', '零卡可乐'],
    per100g: { kcal: 0, protein: 0, carbs: 0, fat: 0 },
    servings: [{ label: '一罐', grams: 330 }],
    defaultServing: 0, tags: ['零卡'],
  },
  {
    id: 'beer', name: '啤酒', emoji: '🍺', category: '饮品',
    per100g: { kcal: 43, protein: 0.5, carbs: 3.6, fat: 0 },
    servings: [{ label: '一罐', grams: 330 }, { label: '一瓶', grams: 500 }],
    defaultServing: 0,
  },
  {
    id: 'protein-powder', name: '乳清蛋白粉', emoji: '🥤', category: '乳品', aliases: ['蛋白粉'],
    per100g: { kcal: 400, protein: 75, carbs: 7, fat: 6 },
    servings: [{ label: '一勺', grams: 30 }, { label: '两勺', grams: 60 }],
    defaultServing: 0, tags: ['高蛋白'],
  },
  {
    id: 'coconut-water', name: '椰子水', emoji: '🥥', category: '饮品',
    per100g: { kcal: 19, protein: 0.7, carbs: 3.7, fat: 0.2 },
    servings: [{ label: '一瓶', grams: 330 }],
    defaultServing: 0, tags: ['低卡'],
  },

  // ── 菜肴 / 快餐 ──────────────────────────────────────
  {
    id: 'beef-noodle', name: '牛肉面', emoji: '🍜', category: '菜肴', aliases: ['兰州牛肉面', '红烧牛肉面'],
    per100g: { kcal: 120, protein: 6, carbs: 18, fat: 2.5 },
    servings: [{ label: '一碗', grams: 500 }, { label: '小碗', grams: 350 }],
    defaultServing: 0,
  },
  {
    id: 'tomato-egg-noodle', name: '番茄鸡蛋面', emoji: '🍜', category: '菜肴', aliases: ['西红柿鸡蛋面'],
    per100g: { kcal: 105, protein: 5, carbs: 16, fat: 2.5 },
    servings: [{ label: '一碗', grams: 450 }],
    defaultServing: 0,
  },
  {
    id: 'fried-rice', name: '蛋炒饭', emoji: '🍚', category: '菜肴', aliases: ['炒饭', '扬州炒饭'],
    per100g: { kcal: 174, protein: 4.7, carbs: 27, fat: 5.5 },
    servings: [{ label: '一份', grams: 300 }, { label: '半份', grams: 150 }],
    defaultServing: 0,
  },
  {
    id: 'malatang', name: '麻辣烫', emoji: '🌶️', category: '菜肴', aliases: ['冒菜'],
    per100g: { kcal: 130, protein: 6, carbs: 12, fat: 7 },
    servings: [{ label: '一份', grams: 500 }],
    defaultServing: 0,
  },
  {
    id: 'hotpot', name: '清汤火锅', emoji: '🍲', category: '菜肴', aliases: ['火锅'],
    per100g: { kcal: 150, protein: 8, carbs: 8, fat: 9 },
    servings: [{ label: '一人份', grams: 500 }],
    defaultServing: 0,
  },
  {
    id: 'kungpao-chicken', name: '宫保鸡丁', emoji: '🍗', category: '菜肴',
    per100g: { kcal: 190, protein: 13, carbs: 9, fat: 12 },
    servings: [{ label: '一份', grams: 200 }],
    defaultServing: 0,
  },
  {
    id: 'fish-fragrant-pork', name: '鱼香肉丝', emoji: '🥢', category: '菜肴', aliases: ['鱼香肉丝盖饭'],
    per100g: { kcal: 160, protein: 10, carbs: 10, fat: 9 },
    servings: [{ label: '一份', grams: 200 }],
    defaultServing: 0,
  },
  {
    id: 'mapo-tofu', name: '麻婆豆腐', emoji: '🌶️', category: '菜肴',
    per100g: { kcal: 130, protein: 8, carbs: 5, fat: 9 },
    servings: [{ label: '一份', grams: 250 }],
    defaultServing: 0,
  },
  {
    id: 'braised-pork', name: '红烧肉', emoji: '🥩', category: '菜肴',
    per100g: { kcal: 400, protein: 9, carbs: 5, fat: 39 },
    servings: [{ label: '一份', grams: 150 }],
    defaultServing: 0,
  },
  {
    id: 'sweet-sour-pork', name: '糖醋里脊', emoji: '🍖', category: '菜肴',
    per100g: { kcal: 240, protein: 13, carbs: 22, fat: 11 },
    servings: [{ label: '一份', grams: 200 }],
    defaultServing: 0,
  },
  {
    id: 'steamed-fish', name: '清蒸鱼', emoji: '🐟', category: '菜肴',
    per100g: { kcal: 105, protein: 19, carbs: 0.5, fat: 3 },
    servings: [{ label: '一份', grams: 200 }],
    defaultServing: 0, tags: ['高蛋白', '低脂'],
  },
  {
    id: 'burger', name: '汉堡', emoji: '🍔', category: '快餐', aliases: ['牛肉汉堡', '芝士汉堡'],
    per100g: { kcal: 260, protein: 12, carbs: 28, fat: 11 },
    servings: [{ label: '一个', grams: 200 }],
    defaultServing: 0,
  },
  {
    id: 'fries', name: '薯条', emoji: '🍟', category: '快餐', aliases: ['炸薯条'],
    per100g: { kcal: 312, protein: 3.4, carbs: 41, fat: 15 },
    servings: [{ label: '中份', grams: 110 }, { label: '大份', grams: 150 }],
    defaultServing: 0,
  },
  {
    id: 'fried-chicken', name: '炸鸡', emoji: '🍗', category: '快餐', aliases: ['韩式炸鸡', '炸鸡块'],
    per100g: { kcal: 279, protein: 22, carbs: 10, fat: 17 },
    servings: [{ label: '一块', grams: 100 }, { label: '三块', grams: 300 }],
    defaultServing: 0,
  },
  {
    id: 'pizza', name: '披萨', emoji: '🍕', category: '快餐',
    per100g: { kcal: 266, protein: 11, carbs: 33, fat: 10 },
    servings: [{ label: '一片', grams: 100 }, { label: '三片', grams: 300 }],
    defaultServing: 0,
  },
  {
    id: 'sushi', name: '寿司', emoji: '🍣', category: '快餐', aliases: ['三文鱼寿司', '饭团'],
    per100g: { kcal: 150, protein: 6, carbs: 30, fat: 1.5 },
    servings: [{ label: '6贯', grams: 180 }, { label: '12贯', grams: 360 }],
    defaultServing: 0,
  },
  {
    id: 'sandwich', name: '三明治', emoji: '🥪', category: '快餐',
    per100g: { kcal: 230, protein: 10, carbs: 28, fat: 8 },
    servings: [{ label: '一个', grams: 150 }],
    defaultServing: 0,
  },
  {
    id: 'chicken-salad', name: '鸡胸肉沙拉', emoji: '🥗', category: '菜肴', aliases: ['沙拉', '减脂沙拉'],
    per100g: { kcal: 110, protein: 10, carbs: 5, fat: 5 },
    servings: [{ label: '一份', grams: 300 }],
    defaultServing: 0, tags: ['高蛋白', '低卡'],
  },
  {
    id: 'jianbing', name: '煎饼果子', emoji: '🌯', category: '快餐',
    per100g: { kcal: 250, protein: 8, carbs: 35, fat: 9 },
    servings: [{ label: '一个', grams: 200 }],
    defaultServing: 0,
  },
  {
    id: 'roujiamo', name: '肉夹馍', emoji: '🫓', category: '快餐',
    per100g: { kcal: 280, protein: 12, carbs: 30, fat: 12 },
    servings: [{ label: '一个', grams: 150 }],
    defaultServing: 0,
  },
  {
    id: 'cold-noodle', name: '凉皮', emoji: '🍝', category: '快餐', aliases: ['凉面'],
    per100g: { kcal: 140, protein: 4, carbs: 26, fat: 2 },
    servings: [{ label: '一份', grams: 300 }],
    defaultServing: 0,
  },
  {
    id: 'instant-noodles', name: '方便面', emoji: '🍜', category: '快餐', aliases: ['泡面', '拉面'],
    per100g: { kcal: 473, protein: 9, carbs: 61, fat: 21 },
    servings: [{ label: '一包', grams: 100 }],
    defaultServing: 0,
  },
  {
    id: 'xiaolongbao', name: '小笼包', emoji: '🥟', category: '快餐',
    per100g: { kcal: 230, protein: 9, carbs: 28, fat: 9 },
    servings: [{ label: '一笼6个', grams: 120 }],
    defaultServing: 0,
  },
  {
    id: 'pork-congee', name: '皮蛋瘦肉粥', emoji: '🥣', category: '菜肴',
    per100g: { kcal: 66, protein: 3.5, carbs: 9, fat: 1.5 },
    servings: [{ label: '一碗', grams: 300 }],
    defaultServing: 0,
  },
  {
    id: 'egg-pancake', name: '鸡蛋灌饼', emoji: '🫓', category: '快餐',
    per100g: { kcal: 280, protein: 9, carbs: 30, fat: 14 },
    servings: [{ label: '一个', grams: 180 }],
    defaultServing: 0,
  },

  // ── 零食 ─────────────────────────────────────────────
  {
    id: 'chips', name: '薯片', emoji: '🍟', category: '零食', aliases: ['土豆片'],
    per100g: { kcal: 536, protein: 7, carbs: 53, fat: 34 },
    servings: [{ label: '一小包', grams: 40 }, { label: '一包', grams: 70 }],
    defaultServing: 0, tags: ['高脂'],
  },
  {
    id: 'chocolate', name: '巧克力', emoji: '🍫', category: '零食', aliases: ['黑巧克力', '牛奶巧克力'],
    per100g: { kcal: 546, protein: 5, carbs: 61, fat: 31 },
    servings: [{ label: '一排', grams: 40 }, { label: '一块', grams: 10 }],
    defaultServing: 0,
  },
  {
    id: 'cookies', name: '曲奇饼干', emoji: '🍪', category: '零食', aliases: ['饼干', '曲奇'],
    per100g: { kcal: 500, protein: 5, carbs: 65, fat: 24 },
    servings: [{ label: '一块', grams: 15 }, { label: '三块', grams: 45 }],
    defaultServing: 0,
  },
  {
    id: 'mixed-nuts', name: '每日坚果', emoji: '🥜', category: '零食', aliases: ['坚果', '混合坚果'],
    per100g: { kcal: 607, protein: 20, carbs: 21, fat: 54 },
    servings: [{ label: '一小把', grams: 25 }, { label: '一包', grams: 25 }],
    defaultServing: 0, tags: ['优质脂肪'],
  },
  {
    id: 'almonds', name: '杏仁', emoji: '🌰', category: '零食', aliases: ['巴旦木'],
    per100g: { kcal: 579, protein: 21, carbs: 22, fat: 50 },
    servings: [{ label: '一小把', grams: 20 }],
    defaultServing: 0,
  },
  {
    id: 'peanuts', name: '花生', emoji: '🥜', category: '零食', aliases: ['花生米'],
    per100g: { kcal: 567, protein: 26, carbs: 16, fat: 49 },
    servings: [{ label: '一小把', grams: 25 }],
    defaultServing: 0,
  },
  {
    id: 'ice-cream', name: '冰淇淋', emoji: '🍦', category: '零食', aliases: ['雪糕', '冰激凌'],
    per100g: { kcal: 207, protein: 3.5, carbs: 24, fat: 11 },
    servings: [{ label: '一球', grams: 60 }, { label: '一支', grams: 80 }],
    defaultServing: 1,
  },
  {
    id: 'cake', name: '蛋糕', emoji: '🍰', category: '零食', aliases: ['奶油蛋糕', '生日蛋糕'],
    per100g: { kcal: 350, protein: 5, carbs: 45, fat: 17 },
    servings: [{ label: '一块', grams: 100 }],
    defaultServing: 0, tags: ['高糖'],
  },
  {
    id: 'protein-bar', name: '蛋白棒', emoji: '🍫', category: '零食',
    per100g: { kcal: 380, protein: 30, carbs: 35, fat: 10 },
    servings: [{ label: '一根', grams: 60 }],
    defaultServing: 0, tags: ['高蛋白'],
  },
  {
    id: 'popcorn', name: '爆米花', emoji: '🍿', category: '零食',
    per100g: { kcal: 387, protein: 12, carbs: 78, fat: 4.5 },
    servings: [{ label: '一小份', grams: 30 }],
    defaultServing: 0,
  },
  {
    id: 'latiao', name: '辣条', emoji: '🌶️', category: '零食',
    per100g: { kcal: 480, protein: 9, carbs: 48, fat: 28 },
    servings: [{ label: '一小包', grams: 50 }],
    defaultServing: 0,
  },
  {
    id: 'seaweed', name: '海苔', emoji: '🍘', category: '零食',
    per100g: { kcal: 177, protein: 29, carbs: 23, fat: 4 },
    servings: [{ label: '一小包', grams: 10 }],
    defaultServing: 0, tags: ['低卡'],
  },
];

export const FOOD_MAP = new Map(FOODS.map((food) => [food.id, food]));

export const CATEGORIES: Array<'全部' | FoodCategory> = [
  '全部', '主食', '肉蛋', '蔬菜', '水果', '乳品', '饮品', '菜肴', '快餐', '零食',
];

export function searchFoods(query: string, category: '全部' | FoodCategory = '全部'): Food[] {
  const q = query.trim().toLowerCase();
  return FOODS.filter((food) => {
    if (category !== '全部' && food.category !== category) return false;
    if (!q) return true;
    if (food.name.toLowerCase().includes(q)) return true;
    if (food.aliases?.some((alias) => alias.toLowerCase().includes(q))) return true;
    if (food.category.includes(q)) return true;
    return false;
  });
}
