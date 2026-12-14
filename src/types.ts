export type Sex = 'female' | 'male';
export type ActivityKey = 'sedentary' | 'light' | 'moderate' | 'active';
export type GoalType = 'lose' | 'recomp' | 'maintain' | 'gain';
export type MealKey = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type FoodCategory =
  | '主食'
  | '肉蛋'
  | '蔬菜'
  | '水果'
  | '乳品'
  | '饮品'
  | '菜肴'
  | '快餐'
  | '零食';

export interface Macro {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface Serving {
  label: string;
  grams: number;
}

export interface Food {
  id: string;
  name: string;
  emoji: string;
  category: FoodCategory;
  aliases?: string[];
  per100g: Macro;
  servings: Serving[];
  defaultServing: number;
  tags?: string[];
}

export interface Profile {
  name: string;
  sex: Sex;
  age: number;
  heightCm: number;
  startWeightKg: number;
  targetWeightKg: number;
  activity: ActivityKey;
  goal: GoalType;
  weeklyPaceKg: number;
  /** 期望达成日期（ISO），用于按达成周期反推热量缺口。 */
  targetDate?: string;
  createdAt: string;
}

export type EntrySource = 'db' | 'ai' | 'manual';

export interface Entry {
  id: string;
  date: string;
  meal: MealKey;
  name: string;
  emoji: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  source: EntrySource;
  foodId?: string;
  createdAt: number;
  updatedAt?: number;
}

export interface WeightEntry {
  id: string;
  date: string;
  kg: number;
  createdAt: number;
  updatedAt?: number;
}

export interface AppData {
  version: 1;
  onboarded: boolean;
  profile: Profile;
  profileUpdatedAt?: number;
  entries: Entry[];
  weights: WeightEntry[];
  /** 同步用删除标记：id -> 删除时间 */
  deletedEntries?: Record<string, number>;
  deletedWeights?: Record<string, number>;
}

export interface Plan {
  bmr: number;
  tdee: number;
  dailyKcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  weeklyDelta: number;
  /** 每日摄入与日常消耗的差值：负数表示缺口，正数表示盈余。 */
  calorieDelta: number;
  goalDate: string | null;
}

export interface AiFoodItem {
  name: string;
  emoji: string;
  grams: number;
  per100g: Macro;
  confidence: number;
}

export interface AiResult {
  summary: string;
  items: AiFoodItem[];
  notes: string;
  demo?: boolean;
}

export type AiMode = 'managed' | 'byok';

export interface AiQuota {
  date: string;
  month: string;
  dailyLimit: number;
  dailyUsed: number;
  dailyRemaining: number;
  monthlyLimit: number;
  monthlyUsed: number;
  monthlyRemaining: number;
  ipDailyLimit?: number;
  ipDailyUsed?: number;
  ipDailyRemaining?: number;
}

export interface LlmConfigInfo {
  /** 当前使用的识别方式 */
  mode: AiMode;
  /** 当前方式是否已就绪 */
  configured: boolean;
  model: string;
  source: 'server' | 'device' | 'none';
  /** 托管服务地址，Web 端为空表示同源 */
  serverUrl: string;
  managedAvailable: boolean;
  managedConfigured: boolean;
  managedModel: string;
  managedMessage: string;
  managedImageRetentionDays: number;
  managedImageRetentionPermanent: boolean;
  quota: AiQuota | null;
  byokConfigured: boolean;
  byokBaseUrl: string;
  byokModel: string;
}
