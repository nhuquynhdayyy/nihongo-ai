import { useEffect, useState } from 'react'

import PracticeScreen from './screens/PracticeScreen'
import ReadingExamScreen from './screens/ReadingExamScreen'
import TranslationPracticeScreen from './screens/TranslationPracticeScreen'
import VocabLookupScreen from './screens/VocabLookupScreen'
import NotebookScreen from './screens/NotebookScreen'
import AdminPage from './screens/AdminPage'
import ProfileScreen from './screens/ProfileScreen'
import AuthModal, { UserProfile } from './components/AuthModal'
import AiLoadingGameModal from './components/AiLoadingGameModal'
import ResetPasswordScreen from './screens/ResetPasswordScreen'

// Menu chỉ hiển thị các tính năng học tập
const studyTabs = [
  { id: 'lookup', path: '/lookup', label: 'Tra cứu' },
  { id: 'notebook', path: '/notebook', label: 'Sổ tay' },
  { id: 'practice', path: '/practice', label: 'Luyện tập' },
  { id: 'reading', path: '/reading', label: 'Đọc hiểu' },
  { id: 'translation', path: '/translation', label: 'Dịch câu' },
] as const

type TabId = (typeof studyTabs)[number]['id'] | 'admin'
type AppTabId = TabId | 'profile' | 'reset-password'

const getTabFromPath = (): AppTabId => {
  if (window.location.pathname === '/admin') return 'admin'
  if (window.location.pathname === '/profile') return 'profile'
  if (window.location.pathname === '/reset-password') return 'reset-password'
  const tab = studyTabs.find((item) => item.path === window.location.pathname)
  return tab?.id ?? 'practice'
}

function App() {
  const [activeTab, setActiveTab] = useState<AppTabId>(getTabFromPath)
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('user_profile')
    return saved ? JSON.parse(saved) : null
  })
  const [isAuthOpen, setIsAuthOpen] = useState(false)

  useEffect(() => {
    const isAvailable =
      studyTabs.some((t) => t.id === activeTab) ||
      activeTab === 'reset-password' ||
      (activeTab === 'admin' && currentUser?.role === 'admin') ||
      (activeTab === 'profile' && Boolean(currentUser))

    if (!isAvailable) {
      window.history.replaceState({}, '', '/practice')
      setActiveTab('practice')
      return
    }

    const currentPath =
      activeTab === 'admin'
        ? '/admin'
        : activeTab === 'profile'
        ? '/profile'
        : activeTab === 'reset-password'
        ? window.location.pathname + window.location.search // Giữ nguyên query param ?token=...
        : studyTabs.find((t) => t.id === activeTab)?.path

    if (currentPath && currentPath !== (window.location.pathname + window.location.search)) {
      window.history.replaceState({}, '', currentPath)
    }

    const handlePopState = () => setActiveTab(getTabFromPath())
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [activeTab, currentUser])

  const navigateTo = (tabId: AppTabId, path: string) => {
    if (tabId === activeTab) return
    window.history.pushState({}, '', path)
    setActiveTab(tabId)
  }

  const handleLogout = () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('user_profile')
    setCurrentUser(null)
    if (activeTab === 'admin' || activeTab === 'profile') {
      window.history.pushState({}, '', '/practice')
      setActiveTab('practice')
    }
  }

  return (
    <div className="min-h-screen bg-bauhaus-background text-bauhaus-foreground">
      <AiLoadingGameModal />
      <header className="border-b-4 border-bauhaus-foreground bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold">NihonGo AI</h1>
            <p className="text-sm text-bauhaus-foreground">Luyện JLPT với câu hỏi sinh bởi AI</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* KHÔNG GIAN HỌC TẬP: Cụm Tab Học Viên */}
            <nav className="flex flex-wrap border-2 border-bauhaus-foreground bg-bauhaus-muted p-1 shadow-hard" aria-label="Màn hình học tập">
              {studyTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`bauhaus-focus px-3 py-2 text-sm font-bold transition duration-200 ease-out ${
                    activeTab === tab.id
                      ? 'bg-bauhaus-blue text-white shadow-hard'
                      : 'text-bauhaus-foreground hover:bg-white'
                  }`}
                  onClick={() => navigateTo(tab.id, tab.path)}
                >
                  {tab.label}
                </button>
              ))}
            </nav>

            {/* KHÔNG GIAN QUẢN LÝ: Tab Admin riêng biệt cho Quản trị viên */}
            {currentUser?.role === 'admin' && (
              <button
                type="button"
                onClick={() => navigateTo('admin', '/admin')}
                className={`bauhaus-focus border-2 border-bauhaus-foreground px-3.5 py-2 text-sm font-extrabold shadow-hard transition duration-200 ${
                  activeTab === 'admin'
                    ? 'bg-bauhaus-red text-white'
                    : 'bg-white text-bauhaus-red hover:bg-red-50'
                }`}
                title="Truy cập Bảng điều khiển Quản trị"
              >
                ⚙ Quản trị (Admin)
              </button>
            )}

            {/* Khu vực Đăng nhập / Tài khoản cá nhân */}
            {currentUser ? (
              <div className="flex items-center gap-3 border-2 border-bauhaus-foreground bg-white px-4 py-2 shadow-hard">
                <div className="text-left leading-snug">
                  <p className="text-sm font-bold text-bauhaus-foreground">
                    {currentUser.full_name || currentUser.email}
                  </p>
                  <span className="inline-block border border-bauhaus-foreground bg-bauhaus-yellow px-1.5 py-0.5 text-[11px] font-extrabold uppercase leading-none">
                    {currentUser.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('profile', '/profile')}
                  className={`border-2 border-bauhaus-foreground px-3 py-1.5 text-xs font-bold shadow-hard transition duration-150 ${activeTab === 'profile' ? 'bg-bauhaus-blue text-white' : 'bg-white hover:bg-bauhaus-muted'}`}
                >
                  Hồ sơ
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="border-2 border-bauhaus-foreground bg-gray-100 px-3 py-1.5 text-xs font-bold shadow-hard transition duration-150 hover:bg-bauhaus-red hover:text-white active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
                >
                  Đăng xuất
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsAuthOpen(true)}
                className="bauhaus-focus border-2 border-bauhaus-foreground bg-bauhaus-yellow px-5 py-2.5 text-sm font-bold text-black shadow-hard transition duration-200 hover:brightness-95 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                Đăng Nhập
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {activeTab === 'lookup' && <VocabLookupScreen />}
        {activeTab === 'notebook' && <NotebookScreen />}
        {activeTab === 'practice' && <PracticeScreen />}
        {activeTab === 'reading' && <ReadingExamScreen />}
        {activeTab === 'translation' && <TranslationPracticeScreen />}
        {activeTab === 'reset-password' && <ResetPasswordScreen />}
        {activeTab === 'profile' && currentUser && (
          <ProfileScreen
            currentUser={currentUser}
            onProfileUpdated={(user) => setCurrentUser(user)}
          />
        )}
        {activeTab === 'admin' && currentUser?.role === 'admin' && <AdminPage />}
      </main>

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onAuthSuccess={(user) => setCurrentUser(user)}
      />
    </div>
  )
}

export default App