import { useMemo, useState } from 'react';
import { Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { CATEGORIES, FOODS, searchFoods } from '../data/foods';
import type { FoodCategory } from '../types';

interface LibraryProps {
  onPickFood: (foodId: string) => void;
}

export function Library({ onPickFood }: LibraryProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'全部' | FoodCategory>('全部');
  const results = useMemo(() => searchFoods(query, category), [query, category]);

  return (
    <div className="page library-page">
      <header className="page-head">
        <div>
          <span className="eyebrow">FOOD DATABASE</span>
          <h1>食物库</h1>
        </div>
        <span className="count-badge">{FOODS.length} 种</span>
      </header>
      <p className="page-sub">常见中餐、外卖和零食的热量参考。</p>

      <div className="library-search">
        <Search size={19} />
        <input
          type="search"
          placeholder="搜米饭、鸡胸肉、奶茶…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="搜索食物"
        />
        {query && (
          <button type="button" className="clear-input" onClick={() => setQuery('')} aria-label="清空搜索">
            <X size={16} />
          </button>
        )}
        <span className="lib-filter">
          <SlidersHorizontal size={16} />
        </span>
      </div>

      <div className="category-scroll" role="tablist" aria-label="食物分类">
        {CATEGORIES.map((item) => (
          <button
            type="button"
            role="tab"
            aria-selected={category === item}
            className={`category-chip ${category === item ? 'active' : ''}`.trim()}
            key={item}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="library-summary">
        <span>{query ? `“${query}” 的结果` : category === '全部' ? '全部食物' : category}</span>
        <em>{results.length} 项</em>
      </div>

      {results.length ? (
        <div className="food-list">
          {results.map((food) => {
            const serving = food.servings[food.defaultServing] || food.servings[0];
            const servingKcal = Math.round((food.per100g.kcal * serving.grams) / 100);
            return (
              <button type="button" className="food-row" key={food.id} onClick={() => onPickFood(food.id)}>
                <span className="food-row-emoji">{food.emoji}</span>
                <span className="food-row-main">
                  <span className="food-row-name">
                    {food.name}
                    {food.tags?.slice(0, 1).map((tag) => (
                      <i key={tag}>{tag}</i>
                    ))}
                  </span>
                  <span className="food-row-meta">
                    {food.per100g.kcal} 千卡/100g
                    <em>·</em>
                    {serving.label} {serving.grams}g 约 {servingKcal} 千卡
                  </span>
                  <span className="food-row-macros">
                    蛋白 {food.per100g.protein}g
                    <em>·</em>
                    碳水 {food.per100g.carbs}g
                    <em>·</em>
                    脂肪 {food.per100g.fat}g
                  </span>
                </span>
                <span className="food-row-add">
                  <Plus size={18} />
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="library-empty">
          <div className="empty-emoji">🔍</div>
          <strong>没有找到「{query}」</strong>
          <p>试试更短的关键词，或切换分类。</p>
          <button
            type="button"
            className="ghost-btn small"
            onClick={() => {
              setQuery('');
              setCategory('全部');
            }}
          >
            查看全部食物
          </button>
        </div>
      )}
    </div>
  );
}
