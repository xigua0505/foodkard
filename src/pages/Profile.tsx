import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  ChevronDown,
  ChevronRight,
  Cloud,
  Download,
  Flame,
  Leaf,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import type { LlmConfigInfo } from '../types';
import { emptyLlmConfig, getLlmConfig, isNative } from '../lib/llm';
import { APP_VERSION, hasFixedServer } from '../lib/managedAI';
import { bmiLabel, bmiOf, formatKcal, goalProgress } from '../lib/nutrition';
import { daysBetween, formatMonthDay, todayISO } from '../lib/date';
import { exportData, parseImport } from '../lib/storage';
import { useToast } from '../components/Toast';

interface ProfilePageProps {
  configVersion: number;
  onEditPlan: () => void;
  onOpenAIConfig: () => void;
  onOpenWeight: () => void;
  onOpenSync: () => void;
  onGoHome: () => void;
}

export function Profile({
  configVersion,
  onEditPlan,
  onOpenAIConfig,
  onOpenWeight,
  onOpenSync,
  onGoHome,
}: ProfilePageProps) {
  const { data, plan, currentWeight, replaceData, loadDemo, clearRecords, sync } = useApp();
  const { show } = useToast();
  const fixedServer = hasFixedServer();
  const [llm, setLlm] = useState<LlmConfigInfo | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    getLlmConfig()
      .then((value) => {
        if (active) setLlm(value);
      })
      .catch(() => {
        if (active) setLlm(emptyLlmConfig());
      });
    return () => {
      active = false;
    };
  }, [configVersion]);

  const bmi = bmiOf(currentWeight, data.profile.heightCm);
  const planDay = Math.max(1, daysBetween(data.profile.createdAt, todayISO()) + 1);
  const weightDelta = currentWeight - data.profile.startWeightKg;
  const progressPercent = goalProgress(
    data.profile.startWeightKg,
    currentWeight,
    data.profile.targetWeightKg,
    data.profile.goal,
  );
  const trackedDays = new Set(data.entries.map((entry) => entry.date)).size;
  const native = isNative();
  const platform = Capacitor.getPlatform();

  function handleDemo() {
    if (
      (data.entries.length > 0 || data.weights.length > 0) &&
      !window.confirm('载入演示数据会覆盖当前的饮食和体重记录（个人资料保留），确定继续吗？')
    ) {
      return;
    }
    loadDemo();
    show('已载入 30 天演示数据', 'success');
    onGoHome();
  }

  function handleExport() {
    exportData(data);
    show('备份文件已导出', 'success');
  }

  async function handleImport(file: File) {
    try {
      const text = await file.text();
      const next = parseImport(text);
      if (!window.confirm(`导入备份将覆盖当前数据：${next.entries.length} 条饮食、${next.weights.length} 条体重。继续吗？`)) {
        return;
      }
      replaceData(next);
      show('数据导入成功', 'success');
    } catch (error) {
      show(error instanceof Error ? error.message : '导入失败，请检查文件', 'error');
    }
  }

  function handleClear() {
    if (!window.confirm('清空所有饮食和体重记录？此操作不可撤销，个人资料会保留。')) return;
    clearRecords();
    show('记录已清空', 'info');
  }

  return (
    <div className="page profile-page">
      <header className="page-head">
        <div>
          <span className="eyebrow">MY SPACE</span>
          <h1>我的</h1>
        </div>
        <button type="button" className="icon-btn glass" onClick={onEditPlan} aria-label="编辑方案">
          <Pencil size={18} />
        </button>
      </header>

      <section className="profile-hero">
        <div className="profile-rings" aria-hidden="true" />
        <div className="profile-top">
          <span className="profile-avatar">
            {data.profile.name.slice(0, 1) || '食'}
            <i>
              <Leaf size={11} />
            </i>
          </span>
          <div className="profile-id">
            <h2>{data.profile.name || '朋友'}</h2>
            <p>
              {goalLabel(data.profile.goal)}计划 · 第 {planDay} 天
            </p>
          </div>
          <button type="button" className="profile-edit" onClick={onEditPlan}>
            <Pencil size={13} />
            编辑
          </button>
        </div>

        <div className="profile-stats">
          <div>
            <span>当前体重</span>
            <strong>
              {currentWeight.toFixed(1)}
              <small>kg</small>
            </strong>
            <em className={weightDelta < 0 ? 'good' : ''}>
              {weightDelta === 0 ? '与初始持平' : `较初始 ${weightDelta > 0 ? '+' : ''}${weightDelta.toFixed(1)}kg`}
            </em>
          </div>
          <div>
            <span>目标体重</span>
            <strong>
              {data.profile.targetWeightKg}
              <small>kg</small>
            </strong>
            <em>BMI {bmi} · {bmiLabel(bmi)}</em>
          </div>
          <div>
            <span>身高</span>
            <strong>
              {data.profile.heightCm}
              <small>cm</small>
            </strong>
            <em>{data.profile.age} 岁</em>
          </div>
        </div>

        <div className="profile-goal">
          <div className="profile-goal-head">
            <span>目标进度</span>
            <strong>{Math.round(progressPercent)}%</strong>
          </div>
          <div className="profile-goal-track">
            <span style={{ width: `${progressPercent}%` }} />
          </div>
          <p>
            {progressPercent >= 100
              ? '目标已达成，接下来好好保持 🎉'
              : `距目标还差 ${Math.abs(currentWeight - data.profile.targetWeightKg).toFixed(1)} kg`}
            <i>·</i>
            每日预算 {formatKcal(plan.dailyKcal)} 千卡
          </p>
        </div>
      </section>

      <section className="card plan-card">
        <div className="card-head">
          <div>
            <span className="eyebrow">MY PLAN</span>
            <h2>我的每日目标</h2>
          </div>
          <button type="button" className="text-btn" onClick={onEditPlan}>
            调整方案
            <ChevronRight size={15} />
          </button>
        </div>
        <div className="plan-kcal-row">
          <div className="plan-kcal-main">
            <strong>{formatKcal(plan.dailyKcal)}</strong>
            <span>千卡 / 天</span>
          </div>
          <div className="plan-macro-chips">
            <span>
              蛋白质 <b>{plan.protein}g</b>
            </span>
            <span>
              碳水 <b>{plan.carbs}g</b>
            </span>
            <span>
              脂肪 <b>{plan.fat}g</b>
            </span>
          </div>
        </div>
        <div className="plan-detail-rows">
          <div>
            <span>基础代谢</span>
            <b>{formatKcal(plan.bmr)} 千卡</b>
          </div>
          <div>
            <span>日常总消耗</span>
            <b>{formatKcal(plan.tdee)} 千卡</b>
          </div>
          <div>
            <span>每周节奏</span>
            <b>
              {data.profile.goal === 'maintain'
                ? '保持当前体重'
                : data.profile.goal === 'recomp'
                  ? `减脂+增肌 · 每周约 ${Math.abs(plan.weeklyDelta).toFixed(2)} kg`
                  : `${data.profile.goal === 'lose' ? '减脂' : '增肌'} · 每周约 ${Math.abs(plan.weeklyDelta).toFixed(2)} kg`}
            </b>
          </div>
          <div>
            <span>每日热量差</span>
            <b>
              {plan.calorieDelta === 0
                ? '维持消耗'
                : `${plan.calorieDelta < 0 ? '缺口' : '盈余'}约 ${formatKcal(Math.abs(plan.calorieDelta))} 千卡`}
            </b>
          </div>
          <div>
            <span>预计达成</span>
            <b>
              {plan.goalDate
                ? formatMonthDay(plan.goalDate)
                : data.profile.goal === 'recomp'
                  ? '体态改善中'
                  : '长期保持'}
            </b>
          </div>
        </div>
      </section>

      <button type="button" className={`ai-settings-card ${llm?.configured ? 'ready' : ''}`.trim()} onClick={onOpenAIConfig}>
        <span className="ai-settings-icon">
          <Sparkles size={20} />
        </span>
        <span className="ai-settings-copy">
          <strong>AI 拍照识别</strong>
          <small>
            {llm?.configured
              ? llm.mode === 'managed'
                ? `${llm.model} · 托管识别${llm.quota ? ` · 今日剩余 ${llm.quota.dailyRemaining} 次` : ''}`
                : `${llm.model} · 本机 Key`
              : llm?.mode === 'managed'
                ? llm.managedMessage || (fixedServer ? '服务端已内置，连接后即可识别' : '配置服务端地址后，不用填写模型 Key 即可识别')
                : '配置视觉大模型后，拍张照片自动记热量'}
          </small>
        </span>
        <span className={`ai-status-pill ${llm?.configured ? 'ready' : ''}`.trim()}>
          <i />
          {llm?.configured
            ? llm.mode === 'managed' && llm.quota && llm.quota.dailyRemaining <= 0
              ? '额度用完'
              : '已就绪'
            : fixedServer
              ? '未连接'
              : '待配置'}
        </span>
        <ChevronRight size={17} className="row-chevron" />
      </button>

      <section className="card sync-card">
        <div className="sync-card-head">
          <span className="sync-card-icon">
            <Cloud size={19} />
          </span>
          <div className="sync-card-copy">
            <strong>数据同步</strong>
            <p>
              {sync.status === 'synced'
                ? '数据已同步到服务端'
                : sync.status === 'syncing'
                  ? '正在同步到服务端…'
                  : sync.status === 'checking'
                    ? '正在连接服务端…'
                    : sync.status === 'local'
                      ? '仅保存在本机'
                      : '同步失败'}
              {sync.message ? ` · ${sync.message}` : ''}
            </p>
          </div>
          <button type="button" className="text-btn" onClick={onOpenSync}>
            管理
            <ChevronRight size={15} />
          </button>
        </div>
        {sync.code && (
          <div className="sync-card-code">
            <span>同步码</span>
            <code>{sync.code.replace(/(.{4})/g, '$1 ').trim()}</code>
          </div>
        )}
        <div className="sync-card-foot">
          <span>最近同步：{sync.lastSyncedAt ? new Date(sync.lastSyncedAt).toLocaleString('zh-CN', { hour12: false }) : '尚未同步'}</span>
          <button type="button" className="sync-mini-btn" onClick={onOpenSync}>
            查看同步设置
          </button>
        </div>
      </section>

      <div className="profile-section-head">
        <h2>记录概览</h2>
        <span>{trackedDays} 天记录 · {data.entries.length} 项食物</span>
      </div>
      <div className="profile-mini-grid">
        <button type="button" className="profile-mini-card" onClick={onGoHome}>
          <span className="mini-icon green">
            <Flame size={17} />
          </span>
          <strong>{trackedDays}</strong>
          <p>记录天数</p>
        </button>
        <button type="button" className="profile-mini-card" onClick={onOpenWeight}>
          <span className="mini-icon amber">
            <Target size={17} />
          </span>
          <strong>{data.weights.length}</strong>
          <p>体重记录</p>
        </button>
        <button type="button" className="profile-mini-card" onClick={onEditPlan}>
          <span className="mini-icon blue">
            <Leaf size={17} />
          </span>
          <strong>{planDay}</strong>
          <p>方案天数</p>
        </button>
      </div>

      <div className="profile-section-head">
        <h2>数据与记录</h2>
      </div>
      <div className="settings-card">
        <button type="button" className="settings-row" onClick={handleDemo}>
          <span className="setting-icon mint">
            <Sparkles size={17} />
          </span>
          <span>
            <strong>载入演示数据</strong>
            <small>用 30 天示例数据快速体验趋势</small>
          </span>
          <ChevronRight size={16} />
        </button>
        <button type="button" className="settings-row" onClick={handleExport}>
          <span className="setting-icon blue">
            <Download size={17} />
          </span>
          <span>
            <strong>导出数据</strong>
            <small>备份全部饮食与体重记录</small>
          </span>
          <ChevronRight size={16} />
        </button>
        <button type="button" className="settings-row" onClick={() => fileRef.current?.click()}>
          <span className="setting-icon amber">
            <Upload size={17} />
          </span>
          <span>
            <strong>导入数据</strong>
            <small>从好好吃饭导出的 JSON 备份恢复</small>
          </span>
          <ChevronRight size={16} />
        </button>
        <button type="button" className="settings-row danger" onClick={handleClear}>
          <span className="setting-icon red">
            <Trash2 size={17} />
          </span>
          <span>
            <strong>清空记录</strong>
            <small>保留个人资料，删除全部饮食与体重</small>
          </span>
          <ChevronRight size={16} />
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="visually-hidden-input"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void handleImport(file);
        }}
      />

      <button type="button" className="weight-quick-link" onClick={onOpenWeight}>
        <span>
          <Plus size={16} />
        </span>
        记录今天的体重
      </button>

      <details className="about-card">
        <summary>
          <span>
            <ShieldCheck size={17} />
            关于好好吃饭与免责声明
          </span>
          <ChevronDown size={16} />
        </summary>
        <div className="about-body">
          <p>
            好好吃饭是一个个人饮食记录工具，帮助你了解每天的摄入、体重和营养结构。
            {native ? ' 数据同步保存在你的好好吃饭服务端，离线时本机保留缓存。' : ' 数据同步保存在好好吃饭服务端，浏览器仅保留缓存。'}
          </p>
          <p>
            所有热量与营养数据均为估算值，AI 识别结果可能存在偏差，不能替代医生或注册营养师的专业建议。
            如有疾病、孕期或特殊饮食需求，请咨询专业人士。
          </p>
          <p className="about-meta">
            版本 {APP_VERSION} ·{' '}
            {platform === 'ios' ? '为 iPhone 优化' : platform === 'android' ? '为 Android 手机优化' : '网页版'} ·
            用食物记录生活
          </p>
        </div>
      </details>

      <p className="brand-foot">好好吃饭 · 每一餐都算数</p>
    </div>
  );
}

function goalLabel(goal: 'lose' | 'recomp' | 'maintain' | 'gain'): string {
  return goal === 'lose'
    ? '减脂'
    : goal === 'recomp'
      ? '减脂+增肌'
      : goal === 'gain'
        ? '增肌'
        : '保持';
}
