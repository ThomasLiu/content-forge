'use client';

import { useState } from 'react';

// Pipeline 状态
interface PipelineStatus {
  status: 'idle' | 'running' | 'completed' | 'error';
  currentStep: string;
  steps: {
    name: string;
    status: 'pending' | 'running' | 'completed' | 'error';
    message?: string;
  }[];
}

const DEFAULT_STEPS = [
  { name: '配置加载', status: 'pending' as const },
  { name: '数据库初始化', status: 'pending' as const },
  { name: 'LLM 初始化', status: 'pending' as const },
  { name: '信息采集', status: 'pending' as const },
  { name: 'LLM 评分', status: 'pending' as const },
  { name: '智能选题', status: 'pending' as const },
  { name: '深度调研', status: 'pending' as const },
  { name: 'AI 写作', status: 'pending' as const },
  { name: '封面生成', status: 'pending' as const },
];

export default function Home() {
  const [status, setStatus] = useState<PipelineStatus>({
    status: 'idle',
    currentStep: '',
    steps: DEFAULT_STEPS,
  });

  const runPipeline = async () => {
    setStatus({
      status: 'running',
      currentStep: '启动中...',
      steps: DEFAULT_STEPS.map(s => ({ ...s, status: 'pending' as const })),
    });

    // 模拟流水线运行
    for (let i = 0; i < DEFAULT_STEPS.length; i++) {
      const step = DEFAULT_STEPS[i];
      
      setStatus(prev => ({
        ...prev,
        currentStep: step.name,
        steps: prev.steps.map((s, idx) => 
          idx === i ? { ...s, status: 'running' as const } : s
        ),
      }));

      await new Promise(resolve => setTimeout(resolve, 1000));
      
      setStatus(prev => ({
        ...prev,
        steps: prev.steps.map((s, idx) => 
          idx === i ? { ...s, status: 'completed' as const, message: '完成' } : s
        ),
      }));
    }

    setStatus(prev => ({
      ...prev,
      status: 'completed',
      currentStep: '完成！',
    }));
  };

  const getStatusColor = (stepStatus: string) => {
    switch (stepStatus) {
      case 'completed': return 'text-green-600 bg-green-50';
      case 'running': return 'text-blue-600 bg-blue-50 animate-pulse';
      case 'error': return 'text-red-600 bg-red-50';
      default: return 'text-gray-400 bg-gray-50';
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Section */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4">🚀 快速开始</h2>
        <p className="text-gray-600 mb-4">
          一键运行完整流水线，从信息采集到文章生成全自动完成。
        </p>
        <button
          onClick={runPipeline}
          disabled={status.status === 'running'}
          className={`px-6 py-3 rounded-lg font-medium text-white transition ${
            status.status === 'running'
              ? 'bg-gray-400 cursor-not-allowed'
              : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          {status.status === 'running' ? '运行中...' : '▶ 运行流水线'}
        </button>
      </div>

      {/* Pipeline Steps */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4">📋 流水线状态</h2>
        
        {status.status === 'idle' ? (
          <p className="text-gray-500">点击上方按钮启动流水线</p>
        ) : (
          <div className="space-y-3">
            {status.steps.map((step, idx) => (
              <div key={idx} className="flex items-center gap-4">
                <div className={`w-32 px-3 py-2 rounded-lg text-sm font-medium ${getStatusColor(step.status)}`}>
                  {step.status === 'completed' ? '✓' : step.status === 'running' ? '⟳' : '○'} {step.name}
                </div>
                <div className="flex-1">
                  {step.message && (
                    <span className="text-sm text-gray-500">{step.message}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Features */}
      <div className="grid md:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="font-semibold mb-2">🔍 三源采集</h3>
          <p className="text-sm text-gray-600">
            Hacker News + GitHub Trending + RSS 订阅源并行采集
          </p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="font-semibold mb-2">🎯 智能选题</h3>
          <p className="text-sm text-gray-600">
            LLM 多维度评分 + 综合决策选出最佳主题
          </p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="font-semibold mb-2">✍️ AI 写作</h3>
          <p className="text-sm text-gray-600">
            DeerFlow 风格，真人真事优先，事实校验
          </p>
        </div>
      </div>
    </div>
  );
}
