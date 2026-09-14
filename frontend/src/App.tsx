import { useState } from 'react'

import PracticeScreen from './screens/PracticeScreen'
import ReadingExamScreen from './screens/ReadingExamScreen'
import TranslationPracticeScreen from './screens/TranslationPracticeScreen'
import VocabLookupScreen from './screens/VocabLookupScreen'

const tabs = [
  { id: 'lookup', label: 'Tra cứu' },
  { id: 'practice', label: 'Luyện tập' },
  { id: 'reading', label: 'Đọc hiểu' },
  { id: 'translation', label: 'Dịch câu' },
] as const

type TabId = (typeof tabs)[number]['id']

function App() {
  const [activeTab, setActiveTab] = useState<TabId>('practice')

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold">NihonGo AI</h1>
            <p className="text-sm text-slate-600">Luyện JLPT với câu hỏi sinh bởi AI</p>
          </div>
          <nav className="flex rounded-md border border-slate-200 bg-slate-100 p-1" aria-label="Màn hình">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`rounded px-3 py-2 text-sm font-medium transition ${
                  activeTab === tab.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white'
                }`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {activeTab === 'lookup' && <VocabLookupScreen />}
        {activeTab === 'practice' && <PracticeScreen />}
        {activeTab === 'reading' && <ReadingExamScreen />}
        {activeTab === 'translation' && <TranslationPracticeScreen />}
      </main>
    </div>
  )
}

export default App
