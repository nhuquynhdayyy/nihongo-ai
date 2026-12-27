import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom'

import PracticeScreen from './screens/PracticeScreen'
import TranslationPracticeScreen from './screens/TranslationPracticeScreen'
import VocabLookupScreen from './screens/VocabLookupScreen'
import LearnScreen from './features/learn/LearnScreen'
import NotebookScreen from './screens/NotebookScreen'
import AdminPage from './screens/AdminPage'
import ProfileScreen from './screens/ProfileScreen'
import SettingsScreen from './screens/SettingsScreen'
import ProgressOverview from './components/ProgressOverview'
import AuthModal, { UserProfile } from './components/AuthModal'
import AiLoadingGameModal from './components/AiLoadingGameModal'
import DailyDashboardScreen from './screens/DailyDashboardScreen'
import SenseiChatWidget from './components/SenseiChatWidget'
import ResetPasswordScreen from './screens/ResetPasswordScreen'
import { CustomReadingPractice } from './components/reading/CustomReadingPractice'
import { apiClient } from './lib/apiClient'
import { InstantTranslator } from "./components/translation/InstantTranslator";
import { AnimateUIProvider } from '@animate-ui/react/provider'

interface DashboardHeaderData {
  streak_count: number
}

const studyTabs = [
  { id: 'learn-beginner', path: '/learn/beginner', label: 'Nhập môn' },
  { id: 'learn-jlpt', path: '/learn/jlpt', label: 'N5 – N1' },
  { id: 'lookup', path: '/lookup', label: 'Tra cứu' },
  { id: 'notebook', path: '/notebook', label: 'Sổ tay' },
  { id: 'practice', path: '/practice', label: 'Luyện tập' },
  { id: 'reading', path: '/reading', label: 'Đọc hiểu' },
  { id: 'translation', path: '/translation', label: 'Dịch câu' },
  { id: 'instant-translate', path: '/instant-translate', label: 'Dịch nhanh' },
] as const

const learnSubTabs = [
  { id: 'learn-beginner', path: '/learn/beginner', label: 'Nhập môn' },
  { id: 'learn-jlpt', path: '/learn/jlpt', label: 'N5 – N1' },
] as const

const shellTabs = [
  { id: 'today', label: 'Hôm nay', glyph: '今', color: 'bg-bauhaus-red' },
  { id: 'learn', label: 'Học', glyph: '学', color: 'bg-bauhaus-blue' },
  { id: 'lookup', label: 'Tra cứu', glyph: '調', color: 'bg-emerald-400', path: '/lookup' },
  { id: 'practice', label: 'Luyện', glyph: '練', color: 'bg-bauhaus-yellow' },
  { id: 'reading', label: 'Đọc hiểu', glyph: '読', color: 'bg-orange-400' },
  { id: 'translation', label: 'Luyện dịch', glyph: '訳', color: 'bg-bauhaus-blue' },
  { id: 'instant-translate', label: 'Dịch nhanh', glyph: '速', color: 'bg-bauhaus-yellow', path: '/instant-translate' },
  { id: 'notebook', label: 'Ôn', glyph: '復', color: 'bg-bauhaus-red' },
  { id: 'progress', label: 'Tiến độ', glyph: '進', color: 'bg-emerald-400', path: '/progress' },
] as const

type TabId =
  | (typeof studyTabs)[number]['id']
  | 'admin'
  | 'today'
  | 'instant-translate'

type AppTabId = TabId | 'progress' | 'profile' | 'settings' | 'account' | 'reset-password'

const getTabFromPath = (): AppTabId => {
  if (window.location.pathname.startsWith('/admin')) return 'admin'
  if (window.location.pathname === '/today') return 'today'
  if (window.location.pathname === '/learn/jlpt') return 'learn-jlpt'
  if (window.location.pathname === '/learn' || window.location.pathname === '/learn/beginner') return 'learn-beginner'
  if (window.location.pathname === '/progress') return 'progress'
  if (window.location.pathname === '/profile') return 'profile'
  if (window.location.pathname === '/account' || window.location.pathname === '/settings') return 'settings'
  if (window.location.pathname === '/reset-password') return 'reset-password'
  const tab = studyTabs.find((item) => item.path === window.location.pathname)
  return tab?.id ?? 'practice'
}

const getTabFromPathForPath = (path: string): AppTabId => {
  if (path.startsWith('/admin')) return 'admin'
  if (path === '/today') return 'today'
  if (path === '/learn/jlpt') return 'learn-jlpt'
  if (path === '/learn' || path === '/learn/beginner') return 'learn-beginner'
  if (path === '/progress') return 'progress'
  if (path === '/profile') return 'profile'
  if (path === '/account' || path === '/settings') return 'settings'
  if (path === '/reset-password') return 'reset-password'
  const tab = studyTabs.find((item) => item.path === path)
  return tab?.id ?? 'practice'
}

function AdminRouteGuard({ currentUser }: { currentUser: UserProfile | null }) {
  return currentUser?.role === 'admin' ? <Outlet /> : <Navigate to="/practice" replace />
}

function AppContent() {
  const location = useLocation()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<AppTabId>(getTabFromPath)
  const [isLearnMenuOpen, setIsLearnMenuOpen] = useState(() => {
    const initialTab = getTabFromPath()
    return initialTab === 'learn-beginner' || initialTab === 'learn-jlpt'
  })
  const [isSidebarOpen, setIsSidebarOpen] = useState(true)
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('user_profile')
    return saved ? JSON.parse(saved) : null
  })
  const [isAuthOpen, setIsAuthOpen] = useState(false)
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false)
  const userMenuRef = useRef<HTMLDivElement>(null)
  const dashboardHeader = useQuery({
    queryKey: ['daily-dashboard'],
    queryFn: async () => (await apiClient.get<DashboardHeaderData>('/api/user/daily-dashboard')).data,
    enabled: Boolean(currentUser) && activeTab !== 'admin',
    retry: false,
  })

  useEffect(() => {
    // Nested Admin routes own their URL; do not normalize them back to /admin.
    if (location.pathname.startsWith('/admin')) return

    const isAvailable =
      studyTabs.some((tab) => tab.id === activeTab) ||
      activeTab === 'today' ||
      activeTab === 'instant-translate' || // 👈 THÊM DÒNG NÀY
      activeTab === 'progress' ||
      activeTab === 'reset-password' ||
      (activeTab === 'admin' && currentUser?.role === 'admin') ||
      ((activeTab === 'progress' || activeTab === 'profile' || activeTab === 'settings' || activeTab === 'account') && Boolean(currentUser))

    if (!isAvailable) {
      navigate('/practice', { replace: true })
      setActiveTab('practice')
      return
    }

    const currentPath =
      activeTab === 'today'
        ? '/today'
        : activeTab === 'admin'
        ? '/admin'
        : activeTab === 'progress'
        ? '/progress'
        : activeTab === 'profile'
        ? '/profile'
        : activeTab === 'settings' || activeTab === 'account'
        ? '/settings'
        : activeTab === 'reset-password'
        ? window.location.pathname + window.location.search
        : activeTab === 'lookup'
        ? `/lookup${window.location.search}`
        : studyTabs.find((tab) => tab.id === activeTab)?.path

    if (currentPath && currentPath !== (window.location.pathname + window.location.search)) {
      navigate(currentPath, { replace: true })
    }

    const handlePopState = () => setActiveTab(getTabFromPath())
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [activeTab, currentUser, location.pathname, navigate])

  useEffect(() => {
    if (activeTab === 'learn-beginner' || activeTab === 'learn-jlpt') {
      setIsLearnMenuOpen(true)
    }
  }, [activeTab])

  useEffect(() => {
    if (!isUserMenuOpen) return
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !userMenuRef.current?.contains(event.target)) setIsUserMenuOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsUserMenuOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [isUserMenuOpen])

  const navigateTo = (tabId: AppTabId, path: string) => {
    if (tabId === activeTab) return
    navigate(path)
    setActiveTab(tabId)
  }

  const handleAuthSuccess = (user: UserProfile, destination: '/admin' | '/practice') => {
    setCurrentUser(user)
    navigate(destination)
    setActiveTab(destination === '/admin' ? 'admin' : 'practice')
  }

  const handleLogout = () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('user_profile')
    setCurrentUser(null)
    if (activeTab === 'admin' || activeTab === 'progress' || activeTab === 'profile' || activeTab === 'settings' || activeTab === 'account') {
      navigate('/practice')
      setActiveTab('practice')
    }
  }

  const switchToStudentUi = () => navigateTo('practice', '/practice')

  if (location.pathname.startsWith('/admin')) {
    const adminPage = (
      <AdminPage
        adminName={currentUser?.full_name || currentUser?.email || 'Admin'}
        onLogout={handleLogout}
        onSwitchToStudent={switchToStudentUi}
      />
    )

    return (
      <Routes>
        <Route path="/admin" element={<AdminRouteGuard currentUser={currentUser} />}>
          <Route index element={adminPage} />
          <Route path="passages" element={adminPage} />
          <Route path="vocab" element={adminPage} />
          <Route path="grammar" element={adminPage} />
          <Route path="users" element={adminPage} />
          <Route path="import" element={adminPage} />
          <Route path="*" element={<Navigate to="/admin/passages" replace />} />
        </Route>
      </Routes>
    )
  }

  return (
    <div className="min-h-screen bg-bauhaus-background text-bauhaus-foreground">
      <AiLoadingGameModal />
      <SenseiChatWidget />
      <aside className={`app-sidebar ${isSidebarOpen ? 'is-open' : 'is-collapsed'} border-b-4 border-bauhaus-foreground bg-bauhaus-background lg:border-b-0 lg:border-r-4`} aria-label="Điều hướng chính">
        <div className="app-sidebar-inner mx-auto flex max-w-7xl flex-col gap-5 px-4 py-4 lg:h-screen lg:max-w-none lg:px-3">
          <div className="app-sidebar-brand flex items-center gap-3">
            <button
              type="button"
              className="app-sidebar-toggle bauhaus-focus grid h-11 w-11 shrink-0 place-items-center border-2 border-bauhaus-foreground bg-white text-2xl font-black shadow-hard"
              aria-label={isSidebarOpen ? 'Thu gọn menu' : 'Mở rộng menu'}
              aria-expanded={isSidebarOpen}
              onClick={() => setIsSidebarOpen((open) => !open)}
            >
              ☰
            </button>
          </div>

          <nav className="app-main-nav flex flex-col gap-2" aria-label="Điều hướng chính">
            {shellTabs.map((tab) => {
              if (tab.id === 'learn') {
                const isLearnActive = activeTab === 'learn-beginner' || activeTab === 'learn-jlpt'
                return (
                  <div className="app-nav-group" key="learn-group">
                    <button
                      type="button"
                      className={`app-nav-item app-nav-parent bauhaus-focus flex w-full items-center gap-3 px-3 py-2 text-sm font-black transition ${isLearnActive ? 'is-parent-active' : ''}`}
                      aria-expanded={isLearnMenuOpen}
                      aria-controls="learn-submenu"
                      onClick={() => setIsLearnMenuOpen((open) => !open)}
                    >
                      <span className={`grid h-7 w-7 place-items-center border-2 border-bauhaus-foreground text-lg ${tab.color}`}>
                        {tab.glyph}
                      </span>
                      <span className="app-nav-label">Học</span>
                    </button>
                    {isLearnMenuOpen && (
                      <div id="learn-submenu" className="app-nav-submenu" aria-label="Các mục học">
                        {learnSubTabs.map((subTab) => (
                          <button
                            key={subTab.id}
                            type="button"
                            className="app-nav-subitem bauhaus-focus"
                            aria-current={activeTab === subTab.id ? 'page' : undefined}
                            onClick={() => navigateTo(subTab.id, subTab.path)}
                          >
                            {subTab.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              }

              const targetId: AppTabId = tab.id === 'progress' && !currentUser ? 'practice' : tab.id
              const targetPath =
                targetId === 'progress'
                  ? '/progress'
                  : targetId === 'today'
                  ? '/today'
                  : studyTabs.find((item) => item.id === targetId)?.path ?? '/practice'
              return (
                <button
                  key={`${tab.id}-${tab.label}`}
                  type="button"
                  aria-current={activeTab === tab.id ? 'page' : undefined}
                  className={`app-nav-item bauhaus-focus flex w-full items-center gap-3 px-3 py-2 text-sm font-black transition ${
                    activeTab === tab.id ? 'bg-bauhaus-blue ring-2 ring-bauhaus-blue ring-offset-2' : ''
                  }`}
                  onClick={() => navigateTo(targetId, targetPath)}
                >
                  <span
                    className={`grid h-7 w-7 place-items-center border-2 border-bauhaus-foreground text-lg ${tab.color}`}
                  >
                    <span aria-hidden="true">{tab.glyph}</span>
                  </span>
                  <span className="app-nav-label">{tab.label}</span>
                </button>
              )
            })}
          </nav>
        </div>

      </aside>

      <header className="app-topbar border-b-4 border-bauhaus-foreground bg-bauhaus-background">
        <div className={`app-topbar-inner ${isSidebarOpen ? 'sidebar-open' : 'sidebar-collapsed'} mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-4 py-3`}>
          <div className="app-topbar-brand mr-auto flex items-center gap-3">
            <div className="grid h-12 w-12 rotate-[-4deg] place-items-center border-4 border-bauhaus-foreground bg-bauhaus-red text-2xl font-black shadow-hard">
              日
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight">NihonGo AI</h1>
            </div>
          </div>
          <div className="app-header-status flex flex-wrap items-center gap-2">
            <span className="app-status-badge app-status-streak border-2 border-bauhaus-foreground bg-bauhaus-yellow px-3 py-1 text-sm font-black shadow-hard">
              {`${dashboardHeader.data?.streak_count ?? 0} ngày liền`}
            </span>
            <span className="app-status-badge app-status-level border-2 border-bauhaus-foreground bg-white px-3 py-1 text-sm font-black shadow-hard">
              {currentUser?.target_level ? `Mục tiêu ${currentUser.target_level}` : 'Chưa đặt mục tiêu'}
            </span>
            <span className="app-status-badge app-status-theme border-2 border-bauhaus-foreground bg-white px-3 py-1 text-sm font-black shadow-hard">
              ◐
            </span>
            <div className="app-account-actions flex flex-wrap items-center gap-2">
              {currentUser ? (
                <div ref={userMenuRef} className="relative">
                  <button type="button" aria-haspopup="menu" aria-expanded={isUserMenuOpen} onClick={() => setIsUserMenuOpen((open) => !open)} className="border-2 border-bauhaus-foreground bg-white px-3 py-2 text-xs font-bold shadow-hard focus:outline-none focus-visible:ring-2 focus-visible:ring-bauhaus-blue">
                    {currentUser.full_name || currentUser.email}
                  </button>
                  {isUserMenuOpen && <div className="app-user-menu absolute right-0 top-full z-30 mt-2 min-w-48 border-2 border-bauhaus-foreground bg-white p-2 shadow-hard" role="menu">
                    <button type="button" role="menuitem" className="app-user-menu-item w-full px-3 py-2 text-left text-sm font-bold" onClick={() => { setIsUserMenuOpen(false); navigateTo('profile', '/profile') }}>Hồ sơ</button>
                    <button type="button" role="menuitem" className="app-user-menu-item w-full px-3 py-2 text-left text-sm font-bold" onClick={() => { setIsUserMenuOpen(false); navigateTo('settings', '/settings') }}>Cài đặt</button>
                    <button type="button" role="menuitem" className="app-user-menu-item w-full px-3 py-2 text-left text-sm font-bold" onClick={() => { setIsUserMenuOpen(false); handleLogout() }}>Đăng xuất</button>
                  </div>}
                </div>
              ) : (
                <button type="button" onClick={() => setIsAuthOpen(true)} className="border-2 border-bauhaus-foreground bg-bauhaus-yellow px-4 py-1.5 text-sm font-black shadow-hard">
                  Đăng nhập
                </button>
              )}
              {currentUser?.role === 'admin' && (
                <button type="button" onClick={() => navigateTo('admin', '/admin')} className="border-2 border-bauhaus-foreground bg-bauhaus-red px-3 py-1.5 text-sm font-black text-white shadow-hard">
                  Admin
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className={`app-main-content ${isSidebarOpen ? 'sidebar-open' : 'sidebar-collapsed'} mx-auto max-w-7xl px-4 py-6`}>
        {activeTab === 'today' && (
          <DailyDashboardScreen onNavigate={(path) => navigateTo(getTabFromPathForPath(path), path)} />
        )}
        {activeTab === 'learn-beginner' && (
          <LearnScreen
            section="beginner"
            isLoggedIn={Boolean(currentUser)}
            onOpenAuthModal={() => setIsAuthOpen(true)}
          />
        )}
        {activeTab === 'learn-jlpt' && (
          <LearnScreen
            section="jlpt"
            isLoggedIn={Boolean(currentUser)}
            onOpenAuthModal={() => setIsAuthOpen(true)}
          />
        )}
        {activeTab === 'lookup' && <VocabLookupScreen />}
        {activeTab === 'notebook' && <NotebookScreen />}
        {activeTab === 'practice' && <PracticeScreen />}
        {/* Đọc hiểu cá nhân: dán/tải bài đọc và tạo câu hỏi riêng. */}
        {activeTab === 'reading' && <CustomReadingPractice />}
        {activeTab === 'translation' && <TranslationPracticeScreen />}
        {activeTab === 'instant-translate' && <InstantTranslator />}
        {activeTab === 'reset-password' && <ResetPasswordScreen />}
        {activeTab === 'progress' && currentUser && (
          <section className="nihongo-dashboard space-y-5">
            <ProgressOverview />
          </section>
        )}
        {activeTab === 'profile' && currentUser && (
          <ProfileScreen currentUser={currentUser} onProfileUpdated={setCurrentUser} />
        )}
        {activeTab === 'settings' && currentUser && (
          <SettingsScreen currentUser={currentUser} onProfileUpdated={setCurrentUser} />
        )}
      </main>

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />
    </div>
  )
}

export default function App() {
  return (
    <AnimateUIProvider reducedMotion="user" tempo={1}>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </AnimateUIProvider>
  )
}
