import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Content Forge - AI 全自动写作流水线',
  description: '从信息搜集到草稿上传，端到端自动化',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-gray-50">
        <header className="bg-white shadow-sm">
          <div className="max-w-7xl mx-auto px-4 py-4">
            <h1 className="text-2xl font-bold text-gray-900">🔥 Content Forge</h1>
            <p className="text-sm text-gray-500">AI 全自动写作流水线</p>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
