import { useEffect, useState } from 'react'

import PracticeScreen from './screens/PracticeScreen'
import ReadingExamScreen from './screens/ReadingExamScreen'
import TranslationPracticeScreen from './screens/TranslationPracticeScreen'
import VocabLookupScreen from './screens/VocabLookupScreen'

const tabs = [
  { id: 'lookup', path: '/lookup', label: 'Tra cứu' },
  { id: 'practice', path: '/practice', label: 'Luyện tập' },
  { id: 'reading', path: '/reading', label: 'Đọc hiểu' },
  { id: 'translation', path: '/translation', label: 'Dịch câu' },
] as const

type TabId = (typeof tabs)[number]['id']

const getTabFromPath = (): TabId => {
  const tab = tabs.find((item) => item.path === window.location.pathname)
  return tab?.id ?? 'practice'
}

function App() {
  const [activeTab, setActiveTab] = useState<TabId>(getTabFromPath)

  useEffect(() => {
    if (!tabs.some((tab) => tab.id === activeTab && tab.path === window.location.pathname)) {
      window.history.replaceState({}, '', tabs.find((tab) => tab.id === activeTab)?.path ?? '/practice')
    }

    const handlePopState = () => setActiveTab(getTabFromPath())
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [activeTab])

  const navigateTo = (tab: (typeof tabs)[number]) => {
    if (tab.id === activeTab) return
    window.history.pushState({}, '', tab.path)
    setActiveTab(tab.id)
  }

  return (
    <div className="min-h-screen bg-bauhaus-background text-bauhaus-foreground">
      <header className="border-b-4 border-bauhaus-foreground bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-4 py-2 sm:flex-row sm:justify-between">
          <div className="flex h-20 shrink-0 items-center overflow-hidden sm:h-24">
            <img
              src="/nihongo-ai-logo-cropped.png"
              alt="Nihongo AI"
              className="block h-full w-auto max-w-[60vw] object-contain"
            />
          </div>
          <nav className="flex flex-wrap justify-center border-2 border-bauhaus-foreground bg-bauhaus-muted p-1 shadow-hard" aria-label="M&#x00e0;n h&#x00ec;nh">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`bauhaus-focus px-3 py-2 text-sm font-bold transition duration-200 ease-out ${
                  activeTab === tab.id
                    ? 'bg-bauhaus-blue text-white shadow-hard'
                    : 'text-bauhaus-foreground hover:bg-white'
                }`}
                onClick={() => navigateTo(tab)}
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
