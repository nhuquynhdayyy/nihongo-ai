import React, { useState, useEffect } from 'react'
import { apiClient } from '../lib/apiClient'
import Toast from '../components/Toast'

type SkillType = 'READING' | 'VOCAB' | 'GRAMMAR'
type JLPTLevel = 'N1' | 'N2' | 'N3' | 'N4' | 'N5'

interface OptionForm {
  option_key: 'A' | 'B' | 'C' | 'D'
  option_text: string
  is_correct: boolean
}

interface QuestionSchemaItem {
  jlpt_level: JLPTLevel
  skill: SkillType
  question_type: string
  passage_id: string | null
  passage_text: string | null
  question_text: string
  options: OptionForm[]
  explanation: string
}

interface AdminStats {
  total_passages: number
  total_questions: number
  questions_by_type: Record<string, number>
  passages_by_level: Record<string, number>
}

interface PassageListItem {
  id: string
  title: string
  source_url: string
  jlpt_level: string
  clean_content: string
  has_furigana: boolean
  question_count: number
  question_types?: string[]
  created_at: string | null
}

interface PassageDetail {
  id: string
  title: string
  source_url: string
  jlpt_level: string
  clean_content: string
  questions: {
    id: string
    question_text: string
    question_type: string
    explanation: string | null
    options: {
      option_key: string
      option_text: string
      is_correct: boolean
    }[]
  }[]
}

interface QuestionAdminItem {
  id: string
  jlpt_level: string
  question_type: string
  question_text: string
  explanation: string | null
  passage_id?: string | null
  passage_text?: string | null
  options: {
    option_key: string
    option_text: string
    is_correct: boolean
  }[]
}

interface UserAdminItem {
  id: string
  email: string
  full_name: string
  role: 'user' | 'admin'
  target_level: string
  attempt_count: number
  created_at: string | null
}

interface UserActivity {
  id: string
  exam_type: 'reading' | 'vocab' | 'grammar'
  total_questions: number
  correct_count: number
  score: number
  duration_seconds: number
  submitted_at: string | null
}

interface UserAdminDetail extends UserAdminItem {
  submissions: UserActivity[]
}

const QUESTION_TYPES: Record<SkillType, { value: string; label: string }[]> = {
  READING: [
    { value: 'READING_SHORT', label: 'Đoản văn (Ngắn)' },
    { value: 'READING_MEDIUM', label: 'Trung văn (Vừa)' },
    { value: 'READING_LONG', label: 'Trường văn (Dài)' },
    { value: 'READING_COMPARISON', label: 'So sánh ý kiến (A-B)' },
    { value: 'READING_INFO', label: 'Tìm kiếm thông tin (Bảng biểu)' },
  ],
  VOCAB: [
    { value: 'VOCAB_READING', label: 'Cách đọc Hiragana (漢字読み)' },
    { value: 'KANJI_IDENTIFY', label: 'Chọn chữ Hán (表記)' },
    { value: 'WORD_FORMATION', label: 'Từ ghép / Phái sinh (語形成)' },
    { value: 'VOCAB_CONTEXT', label: 'Điền theo ngữ cảnh (文脈規定)' },
    { value: 'SYNONYM_REPLACE', label: 'Tìm từ gần nghĩa (言い換え類義)' },
    { value: 'VOCAB_USAGE', label: 'Cách dùng từ (用法)' },
  ],
  GRAMMAR: [
    { value: 'GRAMMAR_SELECTION', label: 'Điền ngữ pháp câu đơn' },
    { value: 'SENTENCE_ORDER', label: 'Sắp xếp câu dạng sao (★)' },
    { value: 'GRAMMAR_PASSAGE', label: 'Điền ngữ pháp đoạn văn' },
  ],
}

interface AdminPageProps {
  adminName: string
  onLogout: () => void
  onSwitchToStudent: () => void
}

export default function AdminPage({ adminName, onLogout, onSwitchToStudent }: AdminPageProps) {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [activeTab, setActiveTab] = useState<'dashboard' | 'list' | 'vocab' | 'grammar' | 'users' | 'form' | 'json'>('dashboard')
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
  const [loading, setLoading] = useState(false)

  // 1. Passages State
  const [passages, setPassages] = useState<PassageListItem[]>([])
  const [totalPassages, setTotalPassages] = useState(0)
  const [filterLevel, setFilterLevel] = useState<string>('ALL')
  const [passageFilterType, setPassageFilterType] = useState<string>('ALL')
  const [searchKeyword, setSearchKeyword] = useState<string>('')
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 10

  // Modal View Detail State
  const [detailModal, setDetailModal] = useState<PassageDetail | null>(null)

  // 2. Vocab State
  const [vocabQuestions, setVocabQuestions] = useState<QuestionAdminItem[]>([])
  const [totalVocab, setTotalVocab] = useState(0)
  const [vocabFilterLevel, setVocabFilterLevel] = useState<string>('ALL')
  const [vocabFilterType, setVocabFilterType] = useState<string>('ALL')
  const [vocabSearch, setVocabSearch] = useState<string>('')
  const [vocabPage, setVocabPage] = useState(1)

  // 3. Grammar State
  const [grammarQuestions, setGrammarQuestions] = useState<QuestionAdminItem[]>([])
  const [totalGrammar, setTotalGrammar] = useState(0)
  const [grammarFilterLevel, setGrammarFilterLevel] = useState<string>('ALL')
  const [grammarFilterType, setGrammarFilterType] = useState<string>('ALL')
  const [grammarSearch, setGrammarSearch] = useState<string>('')
  const [grammarPage, setGrammarPage] = useState(1)

  // 4. Users State
  const [users, setUsers] = useState<UserAdminItem[]>([])
  const [loadingUsers, setLoadingUsers] = useState(false)
  const [userDetail, setUserDetail] = useState<UserAdminDetail | null>(null)
  const [loadingUserDetail, setLoadingUserDetail] = useState(false)

  // 5. Form State
  const [level, setLevel] = useState<JLPTLevel>('N3')
  const [skill, setSkill] = useState<SkillType>('READING')
  const [qType, setQType] = useState<string>('READING_SHORT')
  const [passageId, setPassageId] = useState('')
  const [passageText, setPassageText] = useState('')
  const [questionText, setQuestionText] = useState('')
  const [options, setOptions] = useState<OptionForm[]>([
    { option_key: 'A', option_text: '', is_correct: true },
    { option_key: 'B', option_text: '', is_correct: false },
    { option_key: 'C', option_text: '', is_correct: false },
    { option_key: 'D', option_text: '', is_correct: false },
  ])
  const [explanation, setExplanation] = useState('')

  // 6. JSON File upload state
  const [jsonContent, setJsonContent] = useState('')

  // ==========================================
  // FETCH APIS
  // ==========================================
  const fetchStats = async () => {
    try {
      const res = await apiClient.get<AdminStats>('/api/admin/stats')
      setStats(res.data)
    } catch {}
  }

  const fetchPassages = async () => {
    setLoading(true)
    try {
      const params: Record<string, any> = { page: currentPage, page_size: pageSize }
      if (filterLevel !== 'ALL') params.level = filterLevel
      if (passageFilterType !== 'ALL') params.q_type = passageFilterType
      if (searchKeyword.trim()) params.keyword = searchKeyword.trim()

      const res = await apiClient.get<{ total: number; items: PassageListItem[] }>('/api/admin/passages', { params })
      setPassages(res.data.items)
      setTotalPassages(res.data.total)
    } catch {
      setToast({ message: 'Không thể tải danh sách bài đọc.', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const fetchVocabQuestions = async () => {
    setLoading(true)
    try {
      const params: Record<string, any> = { skill: 'VOCAB', page: vocabPage, page_size: pageSize }
      if (vocabFilterLevel !== 'ALL') params.level = vocabFilterLevel
      if (vocabFilterType !== 'ALL') params.q_type = vocabFilterType
      if (vocabSearch.trim()) params.keyword = vocabSearch.trim()

      const res = await apiClient.get<{ total: number; items: QuestionAdminItem[] }>('/api/admin/questions', { params })
      setVocabQuestions(res.data.items)
      setTotalVocab(res.data.total)
    } catch {
      setToast({ message: 'Không thể tải danh sách từ vựng.', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const fetchGrammarQuestions = async () => {
    setLoading(true)
    try {
      const params: Record<string, any> = { skill: 'GRAMMAR', page: grammarPage, page_size: pageSize }
      if (grammarFilterLevel !== 'ALL') params.level = grammarFilterLevel
      if (grammarFilterType !== 'ALL') params.q_type = grammarFilterType
      if (grammarSearch.trim()) params.keyword = grammarSearch.trim()

      const res = await apiClient.get<{ total: number; items: QuestionAdminItem[] }>('/api/admin/questions', { params })
      setGrammarQuestions(res.data.items)
      setTotalGrammar(res.data.total)
    } catch {
      setToast({ message: 'Không thể tải danh sách ngữ pháp.', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const fetchUsers = async () => {
    setLoadingUsers(true)
    try {
      const res = await apiClient.get<UserAdminItem[]>('/api/admin/users')
      setUsers(res.data)
    } catch {
      setToast({ message: 'Không thể tải danh sách người dùng.', type: 'error' })
    } finally {
      setLoadingUsers(false)
    }
  }

  useEffect(() => {
    fetchStats()
    fetchUsers()
    fetchVocabQuestions()
    fetchGrammarQuestions()
  }, [])

  useEffect(() => {
    if (activeTab === 'list') fetchPassages()
  }, [activeTab, filterLevel, passageFilterType, currentPage])

  useEffect(() => {
    if (activeTab === 'vocab') fetchVocabQuestions()
  }, [activeTab, vocabFilterLevel, vocabFilterType, vocabPage])

  useEffect(() => {
    if (activeTab === 'grammar') fetchGrammarQuestions()
  }, [activeTab, grammarFilterLevel, grammarFilterType, grammarPage])

  useEffect(() => {
    if (activeTab === 'users') fetchUsers()
  }, [activeTab])

  // ==========================================
  // HANDLERS
  // ==========================================
  const handleSearchPassage = (e: React.FormEvent) => {
    e.preventDefault()
    setCurrentPage(1)
    fetchPassages()
  }

  const handleSearchVocab = (e: React.FormEvent) => {
    e.preventDefault()
    setVocabPage(1)
    fetchVocabQuestions()
  }

  const handleSearchGrammar = (e: React.FormEvent) => {
    e.preventDefault()
    setGrammarPage(1)
    fetchGrammarQuestions()
  }

  const handleToggleRole = async (user: UserAdminItem) => {
    const newRole = user.role === 'admin' ? 'user' : 'admin'
    const confirmMsg =
      newRole === 'admin'
        ? `Nâng cấp người dùng ${user.email} lên quyền ADMIN?`
        : `Hạ quyền người dùng ${user.email} xuống USER?`

    if (!window.confirm(confirmMsg)) return

    try {
      await apiClient.patch(`/api/admin/users/${user.id}/role?role=${newRole}`)
      setToast({ message: `Cập nhật quyền thành công cho ${user.email}`, type: 'success' })
      fetchUsers()
    } catch (err: any) {
      const msg = err?.response?.data?.detail || 'Thao tác đổi quyền thất bại.'
      setToast({ message: msg, type: 'error' })
    }
  }

  const handleViewUserDetail = async (id: string) => {
    setLoadingUserDetail(true)
    try {
      const res = await apiClient.get<UserAdminDetail>(`/api/admin/users/${id}`)
      setUserDetail(res.data)
    } catch {
      setToast({ message: 'Không thể tải hoạt động của người dùng.', type: 'error' })
    } finally {
      setLoadingUserDetail(false)
    }
  }

  const handleViewDetail = async (id: string) => {
    try {
      const res = await apiClient.get<PassageDetail>(`/api/admin/passages/${id}`)
      setDetailModal(res.data)
    } catch {
      setToast({ message: 'Không thể tải chi tiết bài đọc.', type: 'error' })
    }
  }

  const handleDeletePassage = async (id: string, title: string) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa bài đọc: "${title}"?\nCác câu hỏi liên quan sẽ bị xóa vĩnh viễn!`)) {
      return
    }
    try {
      await apiClient.delete(`/api/admin/passages/${id}`)
      setToast({ message: 'Đã xóa bài đọc thành công!', type: 'success' })
      fetchPassages()
      fetchStats()
    } catch {
      setToast({ message: 'Xóa bài đọc thất bại.', type: 'error' })
    }
  }

  const handleDeleteQuestion = async (id: string, isGrammar = false) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa câu hỏi này?')) return
    try {
      await apiClient.delete(`/api/admin/questions/${id}`)
      setToast({ message: 'Đã xóa câu hỏi thành công!', type: 'success' })
      if (isGrammar) {
        fetchGrammarQuestions()
      } else {
        fetchVocabQuestions()
      }
      fetchStats()
    } catch {
      setToast({ message: 'Xóa câu hỏi thất bại.', type: 'error' })
    }
  }

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!questionText.trim()) {
      setToast({ message: 'Vui lòng nhập nội dung câu hỏi.', type: 'error' })
      return
    }
    if (options.some((o) => !o.option_text.trim())) {
      setToast({ message: 'Vui lòng điền đủ 4 đáp án A, B, C, D.', type: 'error' })
      return
    }
    if ((skill === 'READING' || qType === 'GRAMMAR_PASSAGE') && (!passageId.trim() || !passageText.trim())) {
      setToast({ message: 'Phần có đoạn văn cần có Mã bài đọc và Nội dung đoạn văn.', type: 'error' })
      return
    }

    const payload: QuestionSchemaItem[] = [
      {
        jlpt_level: level,
        skill,
        question_type: qType,
        passage_id: (skill === 'READING' || qType === 'GRAMMAR_PASSAGE') ? passageId.trim() : null,
        passage_text: (skill === 'READING' || qType === 'GRAMMAR_PASSAGE') ? passageText.trim() : null,
        question_text: questionText.trim(),
        options,
        explanation: explanation.trim(),
      },
    ]

    setLoading(true)
    try {
      await apiClient.post('/api/admin/import-questions', payload)
      setToast({ message: 'Thêm câu hỏi vào hệ thống thành công!', type: 'success' })
      setQuestionText('')
      setExplanation('')
      fetchStats()
      if (skill === 'VOCAB') {
        fetchVocabQuestions()
        setActiveTab('vocab')
      } else if (skill === 'GRAMMAR') {
        fetchGrammarQuestions()
        setActiveTab('grammar')
      } else {
        fetchPassages()
        setActiveTab('list')
      }
    } catch {
      setToast({ message: 'Lỗi khi lưu dữ liệu. Vui lòng kiểm tra lại.', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const handleImportJson = async () => {
    if (!jsonContent.trim()) {
      setToast({ message: 'Chưa có nội dung JSON để import.', type: 'error' })
      return
    }
    try {
      const parsed = JSON.parse(jsonContent)
      if (!Array.isArray(parsed)) {
        setToast({ message: 'Dữ liệu JSON phải là một mảng [ ... ].', type: 'error' })
        return
      }
      setLoading(true)
      const res = await apiClient.post<{ message: string }>('/api/admin/import-questions', parsed)
      setToast({ message: res.data.message || 'Import thành công!', type: 'success' })
      setJsonContent('')
      fetchStats()
      fetchVocabQuestions()
      fetchGrammarQuestions()
      fetchPassages()
      
      const firstSkill = parsed[0]?.skill
      if (firstSkill === 'GRAMMAR') {
        setActiveTab('grammar')
      } else if (firstSkill === 'VOCAB') {
        setActiveTab('vocab')
      } else {
        setActiveTab('list')
      }
    } catch {
      setToast({ message: 'File JSON không đúng chuẩn định dạng.', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const totalPages = Math.ceil(totalPassages / pageSize) || 1
  const totalVocabPages = Math.ceil(totalVocab / pageSize) || 1
  const totalGrammarPages = Math.ceil(totalGrammar / pageSize) || 1

  const sidebarItems = [
    { id: 'dashboard' as const, icon: '📊', label: 'Thống kê chung' },
    { id: 'list' as const, icon: '📖', label: 'Quản lý Bài đọc' },
    { id: 'vocab' as const, icon: '❓', label: 'Ngân hàng Câu hỏi' },
    { id: 'users' as const, icon: '👥', label: 'Quản lý Người dùng' },
    { id: 'json' as const, icon: '📥', label: 'Import Dữ liệu' },
  ]

  return (
    <div className="min-h-screen bg-bauhaus-background text-bauhaus-foreground lg:flex">
      <aside className="border-b-4 border-bauhaus-foreground bg-white p-4 lg:min-h-screen lg:w-72 lg:border-b-0 lg:border-r-4">
        <div className="mb-8 border-2 border-bauhaus-foreground bg-bauhaus-red p-4 text-white shadow-hard">
          <p className="text-xs font-black uppercase tracking-wider">NihonGo AI</p>
          <h1 className="mt-1 text-xl font-black">Admin CMS</h1>
        </div>
        <nav className="flex gap-2 overflow-x-auto lg:flex-col" aria-label="Điều hướng quản trị">
          {sidebarItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`shrink-0 border-2 border-bauhaus-foreground px-3 py-3 text-left text-sm font-black shadow-hard transition lg:w-full ${
                activeTab === item.id || (item.id === 'vocab' && ['grammar', 'form'].includes(activeTab))
                  ? 'bg-bauhaus-blue text-white'
                  : 'bg-white hover:bg-gray-100'
              }`}
            >
              <span className="mr-2" aria-hidden="true">{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center justify-end gap-2 border-b-4 border-bauhaus-foreground bg-white px-4 py-3">
          <span className="border-2 border-bauhaus-foreground bg-gray-50 px-3 py-2 text-sm font-black">{adminName}</span>
          <button type="button" onClick={onSwitchToStudent} className="border-2 border-bauhaus-foreground bg-bauhaus-yellow px-3 py-2 text-sm font-black shadow-hard">Chuyển sang giao diện Học viên</button>
          <button type="button" onClick={onLogout} className="border-2 border-bauhaus-foreground bg-bauhaus-red px-3 py-2 text-sm font-black text-white shadow-hard">Đăng xuất</button>
        </header>
        <main className="mx-auto max-w-6xl space-y-6 p-4 pb-12 md:p-6">
      {toast && <Toast message={toast.message} onClose={() => setToast(null)} />}

      <header className="border-2 border-bauhaus-foreground bg-white p-6 shadow-hard">
        <h1 className="text-2xl font-bold text-bauhaus-foreground">Khu Vực Quản Trị Hệ Thống (Admin CMS)</h1>
        <p className="mt-1 text-sm text-gray-600">
          Quản lý bài đọc, ngân hàng từ vựng & ngữ pháp, tài khoản học viên và import dữ liệu đề thi JLPT.
        </p>
      </header>

      {/* Stats Cards */}
      {activeTab === 'dashboard' && stats && (
        <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="border-2 border-bauhaus-foreground bg-white p-4 shadow-hard">
            <span className="text-xs font-bold uppercase text-gray-500">Tổng bài đọc</span>
            <p className="text-3xl font-extrabold text-bauhaus-foreground">{stats.total_passages}</p>
          </div>
          <div className="border-2 border-bauhaus-foreground bg-white p-4 shadow-hard">
            <span className="text-xs font-bold uppercase text-gray-500">Tổng câu hỏi</span>
            <p className="text-3xl font-extrabold text-bauhaus-blue">{stats.total_questions}</p>
          </div>
          <div className="col-span-2 border-2 border-bauhaus-foreground bg-white p-4 shadow-hard">
            <span className="text-xs font-bold uppercase text-gray-500">Phân bố câu hỏi theo dạng</span>
            <div className="mt-2 flex max-h-16 flex-wrap gap-1.5 overflow-y-auto">
              {Object.entries(stats.questions_by_type || {}).map(([type, count]) => (
                <span key={type} className="border border-bauhaus-foreground bg-gray-50 px-2 py-0.5 text-[11px] font-bold">
                  {type}: {count}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Navigation 6 Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('list')}
          className={`border-2 border-bauhaus-foreground px-4 py-2 font-bold shadow-hard transition ${
            activeTab === 'list' ? 'bg-bauhaus-blue text-white' : 'bg-white text-bauhaus-foreground hover:bg-gray-100'
          }`}
        >
          Danh Sách Bài Đọc ({totalPassages})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('vocab')}
          className={`border-2 border-bauhaus-foreground px-4 py-2 font-bold shadow-hard transition ${
            activeTab === 'vocab' ? 'bg-emerald-600 text-white' : 'bg-white text-bauhaus-foreground hover:bg-gray-100'
          }`}
        >
          Ngân Hàng Từ Vựng ({totalVocab})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('grammar')}
          className={`border-2 border-bauhaus-foreground px-4 py-2 font-bold shadow-hard transition ${
            activeTab === 'grammar' ? 'bg-amber-600 text-white' : 'bg-white text-bauhaus-foreground hover:bg-gray-100'
          }`}
        >
          Ngân Hàng Ngữ Pháp ({totalGrammar})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`border-2 border-bauhaus-foreground px-4 py-2 font-bold shadow-hard transition ${
            activeTab === 'users' ? 'bg-purple-600 text-white' : 'bg-white text-bauhaus-foreground hover:bg-gray-100'
          }`}
        >
          Quản Lý Người Dùng ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('form')}
          className={`border-2 border-bauhaus-foreground px-4 py-2 font-bold shadow-hard transition ${
            activeTab === 'form' ? 'bg-bauhaus-red text-white' : 'bg-white text-bauhaus-foreground hover:bg-gray-100'
          }`}
        >
          + Thêm Câu Hỏi Mới
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('json')}
          className={`border-2 border-bauhaus-foreground px-4 py-2 font-bold shadow-hard transition ${
            activeTab === 'json' ? 'bg-bauhaus-yellow text-black' : 'bg-white text-bauhaus-foreground hover:bg-gray-100'
          }`}
        >
          Import File JSON
        </button>
      </div>

      {/* TAB 1: DANH SÁCH BÀI ĐỌC */}
      {activeTab === 'list' && (
        <section className="space-y-4 border-2 border-bauhaus-foreground bg-white p-6 shadow-hard">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-bauhaus-foreground pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold">Lọc Level:</span>
              {['ALL', 'N1', 'N2', 'N3', 'N4', 'N5'].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setFilterLevel(lvl)
                    setCurrentPage(1)
                  }}
                  className={`border border-bauhaus-foreground px-3 py-1 text-xs font-bold transition ${
                    filterLevel === lvl ? 'bg-bauhaus-foreground text-white' : 'bg-white hover:bg-gray-100'
                  }`}
                >
                  {lvl}
                </button>
              ))}

              <select
                value={passageFilterType}
                onChange={(e) => {
                  setPassageFilterType(e.target.value)
                  setCurrentPage(1)
                }}
                className="ml-2 border-2 border-bauhaus-foreground p-1 text-xs font-bold"
              >
                <option value="ALL">Tất cả dạng bài</option>
                {QUESTION_TYPES.READING.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleSearchPassage} className="flex gap-2">
              <input
                type="text"
                placeholder="Tìm theo tiêu đề, nội dung..."
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                className="border-2 border-bauhaus-foreground px-3 py-1 text-sm focus:outline-none"
              />
              <button
                type="submit"
                className="border-2 border-bauhaus-foreground bg-bauhaus-blue px-3 py-1 text-sm font-bold text-white shadow-hard active:translate-x-[1px] active:translate-y-[1px]"
              >
                Tìm
              </button>
            </form>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b-2 border-bauhaus-foreground bg-gray-100">
                  <th className="p-3 font-bold">Cấp độ</th>
                  <th className="p-3 font-bold">Dạng bài</th>
                  <th className="p-3 font-bold">Tiêu đề bài đọc</th>
                  <th className="p-3 font-bold">Mã bài (Source ID)</th>
                  <th className="p-3 text-center font-bold">Số câu hỏi</th>
                  <th className="p-3 text-right font-bold">Hành động</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-gray-500">Đang tải danh sách bài đọc...</td>
                  </tr>
                ) : passages.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-gray-500">Không tìm thấy bài đọc nào phù hợp.</td>
                  </tr>
                ) : (
                  passages.map((p) => (
                    <tr key={p.id} className="border-b border-gray-200 hover:bg-gray-50">
                      <td className="p-3">
                        <span className="border border-bauhaus-foreground bg-bauhaus-yellow px-2 py-0.5 text-xs font-bold">
                          {p.jlpt_level}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1">
                          {p.question_types && p.question_types.length > 0 ? (
                            p.question_types.map((t) => (
                              <span key={t} className="border border-gray-400 bg-gray-100 px-1.5 py-0.5 text-[10px] font-mono font-bold text-gray-700">
                                {t}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-gray-400">-</span>
                          )}
                        </div>
                      </td>
                      <td className="max-w-md truncate p-3 font-medium" title={p.title}>{p.title}</td>
                      <td className="p-3 text-xs font-mono text-gray-600">{p.source_url}</td>
                      <td className="p-3 text-center font-bold text-bauhaus-blue">{p.question_count} câu</td>
                      <td className="space-x-2 p-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleViewDetail(p.id)}
                          className="border border-bauhaus-foreground bg-white px-2 py-1 text-xs font-bold hover:bg-gray-100"
                        >
                          Chi tiết
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePassage(p.id, p.title)}
                          className="border border-bauhaus-foreground bg-bauhaus-red px-2 py-1 text-xs font-bold text-white hover:opacity-90"
                        >
                          Xóa
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t-2 border-bauhaus-foreground pt-4 text-sm font-bold">
            <span>Trang {currentPage} / {totalPages}</span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="border-2 border-bauhaus-foreground bg-white px-3 py-1 shadow-hard disabled:opacity-40"
              >
                Trang trước
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="border-2 border-bauhaus-foreground bg-white px-3 py-1 shadow-hard disabled:opacity-40"
              >
                Trang sau
              </button>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: NGÂN HÀNG TỪ VỰNG */}
      {activeTab === 'vocab' && (
        <section className="space-y-4 border-2 border-bauhaus-foreground bg-white p-6 shadow-hard">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-bauhaus-foreground pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold">Level:</span>
              {['ALL', 'N1', 'N2', 'N3', 'N4', 'N5'].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setVocabFilterLevel(lvl)
                    setVocabPage(1)
                  }}
                  className={`border border-bauhaus-foreground px-2.5 py-1 text-xs font-bold transition ${
                    vocabFilterLevel === lvl ? 'bg-bauhaus-foreground text-white' : 'bg-white hover:bg-gray-100'
                  }`}
                >
                  {lvl}
                </button>
              ))}

              <select
                value={vocabFilterType}
                onChange={(e) => {
                  setVocabFilterType(e.target.value)
                  setVocabPage(1)
                }}
                className="ml-2 border-2 border-bauhaus-foreground p-1 text-xs font-bold"
              >
                <option value="ALL">Tất cả dạng bài</option>
                {QUESTION_TYPES.VOCAB.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleSearchVocab} className="flex gap-2">
              <input
                type="text"
                placeholder="Tìm câu hỏi, từ vựng..."
                value={vocabSearch}
                onChange={(e) => setVocabSearch(e.target.value)}
                className="border-2 border-bauhaus-foreground px-3 py-1 text-xs focus:outline-none"
              />
              <button
                type="submit"
                className="border-2 border-bauhaus-foreground bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-hard"
              >
                Tìm
              </button>
            </form>
          </div>

          <div className="space-y-3">
            {loading ? (
              <div className="p-8 text-center text-sm text-gray-500">Đang tải danh sách câu hỏi từ vựng...</div>
            ) : vocabQuestions.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">Không tìm thấy câu hỏi từ vựng nào.</div>
            ) : (
              vocabQuestions.map((q, idx) => (
                <div key={q.id} className="border-2 border-bauhaus-foreground bg-white p-4 shadow-hard">
                  <div className="flex items-start justify-between gap-2 border-b pb-2">
                    <div className="flex items-center gap-2">
                      <span className="border border-bauhaus-foreground bg-bauhaus-yellow px-2 py-0.5 text-xs font-extrabold">
                        {q.jlpt_level}
                      </span>
                      <span className="border border-gray-400 bg-gray-100 px-2 py-0.5 text-xs font-mono font-bold text-gray-700">
                        {q.question_type}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteQuestion(q.id, false)}
                      className="border border-bauhaus-foreground bg-bauhaus-red px-2 py-0.5 text-xs font-bold text-white hover:opacity-90"
                    >
                      Xóa
                    </button>
                  </div>

                  <div
                    className="mt-3 text-sm font-bold text-bauhaus-foreground"
                    dangerouslySetInnerHTML={{ __html: `Câu ${(vocabPage - 1) * pageSize + idx + 1}: ${q.question_text}` }}
                  />

                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs md:grid-cols-4">
                    {q.options.map((opt) => (
                      <div
                        key={opt.option_key}
                        className={`border p-2 ${
                          opt.is_correct
                            ? 'border-emerald-600 bg-emerald-50 font-bold text-emerald-800'
                            : 'border-gray-200 bg-gray-50 text-gray-700'
                        }`}
                      >
                        <span className="font-bold">{opt.option_key}.</span> {opt.option_text}{' '}
                        {opt.is_correct && '✓'}
                      </div>
                    ))}
                  </div>

                  {q.explanation && (
                    <div className="mt-2 text-xs text-gray-600 italic">
                      💡 <strong>Giải thích:</strong> {q.explanation}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-between border-t-2 border-bauhaus-foreground pt-4 text-xs font-bold">
            <span>
              Trang {vocabPage} / {totalVocabPages} ({totalVocab} câu)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={vocabPage <= 1}
                onClick={() => setVocabPage((p) => Math.max(1, p - 1))}
                className="border-2 border-bauhaus-foreground bg-white px-3 py-1 shadow-hard disabled:opacity-40"
              >
                Trang trước
              </button>
              <button
                type="button"
                disabled={vocabPage >= totalVocabPages}
                onClick={() => setVocabPage((p) => Math.min(totalVocabPages, p + 1))}
                className="border-2 border-bauhaus-foreground bg-white px-3 py-1 shadow-hard disabled:opacity-40"
              >
                Trang sau
              </button>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: NGÂN HÀNG NGỮ PHÁP (MỚI BỔ SUNG) */}
      {activeTab === 'grammar' && (
        <section className="space-y-4 border-2 border-bauhaus-foreground bg-white p-6 shadow-hard">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-bauhaus-foreground pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold">Level:</span>
              {['ALL', 'N1', 'N2', 'N3', 'N4', 'N5'].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setGrammarFilterLevel(lvl)
                    setGrammarPage(1)
                  }}
                  className={`border border-bauhaus-foreground px-2.5 py-1 text-xs font-bold transition ${
                    grammarFilterLevel === lvl ? 'bg-bauhaus-foreground text-white' : 'bg-white hover:bg-gray-100'
                  }`}
                >
                  {lvl}
                </button>
              ))}

              <select
                value={grammarFilterType}
                onChange={(e) => {
                  setGrammarFilterType(e.target.value)
                  setGrammarPage(1)
                }}
                className="ml-2 border-2 border-bauhaus-foreground p-1 text-xs font-bold"
              >
                <option value="ALL">Tất cả dạng bài</option>
                {QUESTION_TYPES.GRAMMAR.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleSearchGrammar} className="flex gap-2">
              <input
                type="text"
                placeholder="Tìm câu hỏi ngữ pháp..."
                value={grammarSearch}
                onChange={(e) => setGrammarSearch(e.target.value)}
                className="border-2 border-bauhaus-foreground px-3 py-1 text-xs focus:outline-none"
              />
              <button
                type="submit"
                className="border-2 border-bauhaus-foreground bg-amber-600 px-3 py-1 text-xs font-bold text-white shadow-hard"
              >
                Tìm
              </button>
            </form>
          </div>

          <div className="space-y-3">
            {loading ? (
              <div className="p-8 text-center text-sm text-gray-500">Đang tải danh sách câu hỏi ngữ pháp...</div>
            ) : grammarQuestions.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">Không tìm thấy câu hỏi ngữ pháp nào.</div>
            ) : (
              grammarQuestions.map((q, idx) => (
                <div key={q.id} className="border-2 border-bauhaus-foreground bg-white p-4 shadow-hard">
                  <div className="flex items-start justify-between gap-2 border-b pb-2">
                    <div className="flex items-center gap-2">
                      <span className="border border-bauhaus-foreground bg-bauhaus-yellow px-2 py-0.5 text-xs font-extrabold">
                        {q.jlpt_level}
                      </span>
                      <span className="border border-gray-400 bg-gray-100 px-2 py-0.5 text-xs font-mono font-bold text-gray-700">
                        {q.question_type}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteQuestion(q.id, true)}
                      className="border border-bauhaus-foreground bg-bauhaus-red px-2 py-0.5 text-xs font-bold text-white hover:opacity-90"
                    >
                      Xóa
                    </button>
                  </div>

                  {q.passage_text && (
                    <details className="mt-3 border border-gray-300 bg-gray-50 p-2.5 text-xs">
                      <summary className="cursor-pointer font-bold text-bauhaus-blue hover:underline">
                        📄 Xem đoạn văn đính kèm ({q.passage_id || 'Đoạn văn'})
                      </summary>
                      <div className="mt-2 max-h-48 overflow-y-auto whitespace-pre-line border-t border-gray-200 pt-2 leading-relaxed text-gray-800">
                        {q.passage_text}
                      </div>
                    </details>
                  )}

                  <div
                    className="mt-3 text-sm font-bold text-bauhaus-foreground"
                    dangerouslySetInnerHTML={{ __html: `Câu ${(grammarPage - 1) * pageSize + idx + 1}: ${q.question_text}` }}
                  />

                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs md:grid-cols-4">
                    {q.options.map((opt) => (
                      <div
                        key={opt.option_key}
                        className={`border p-2 ${
                          opt.is_correct
                            ? 'border-amber-600 bg-amber-50 font-bold text-amber-900'
                            : 'border-gray-200 bg-gray-50 text-gray-700'
                        }`}
                      >
                        <span className="font-bold">{opt.option_key}.</span> {opt.option_text}{' '}
                        {opt.is_correct && '✓'}
                      </div>
                    ))}
                  </div>

                  {q.explanation && (
                    <div className="mt-2 text-xs text-gray-600 italic">
                      💡 <strong>Giải thích:</strong> {q.explanation}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-between border-t-2 border-bauhaus-foreground pt-4 text-xs font-bold">
            <span>
              Trang {grammarPage} / {totalGrammarPages} ({totalGrammar} câu)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={grammarPage <= 1}
                onClick={() => setGrammarPage((p) => Math.max(1, p - 1))}
                className="border-2 border-bauhaus-foreground bg-white px-3 py-1 shadow-hard disabled:opacity-40"
              >
                Trang trước
              </button>
              <button
                type="button"
                disabled={grammarPage >= totalGrammarPages}
                onClick={() => setGrammarPage((p) => Math.min(totalGrammarPages, p + 1))}
                className="border-2 border-bauhaus-foreground bg-white px-3 py-1 shadow-hard disabled:opacity-40"
              >
                Trang sau
              </button>
            </div>
          </div>
        </section>
      )}

      {/* TAB 4: QUẢN LÝ NGƯỜI DÙNG */}
      {activeTab === 'users' && (
        <section className="space-y-4 border-2 border-bauhaus-foreground bg-white p-6 shadow-hard">
          <div className="flex items-center justify-between border-b-2 border-bauhaus-foreground pb-3">
            <div>
              <h2 className="text-lg font-bold text-bauhaus-foreground">Danh Sách Học Viên & Quản Trị Viên</h2>
              <p className="text-xs text-gray-500">Giám sát tài khoản, cấp độ mục tiêu và phân quyền hệ thống.</p>
            </div>
            <button
              type="button"
              onClick={fetchUsers}
              className="border-2 border-bauhaus-foreground bg-gray-100 px-3 py-1 text-xs font-bold shadow-hard hover:bg-white"
            >
              Làm mới ↻
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b-2 border-bauhaus-foreground bg-gray-100">
                  <th className="p-3 font-bold">Họ và Tên</th>
                  <th className="p-3 font-bold">Email</th>
                  <th className="p-3 text-center font-bold">Mục tiêu</th>
                  <th className="p-3 text-center font-bold">Vai trò</th>
                  <th className="p-3 text-center font-bold">Đã nộp bài</th>
                  <th className="p-3 font-bold">Ngày tham gia</th>
                  <th className="p-3 text-right font-bold">Phân quyền</th>
                </tr>
              </thead>
              <tbody>
                {loadingUsers ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-gray-500">Đang tải danh sách người dùng...</td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-gray-500">Chưa có người dùng nào.</td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="border-b border-gray-200 hover:bg-gray-50">
                      <td className="p-3 font-bold text-bauhaus-foreground">
                        <button
                          type="button"
                          onClick={() => handleViewUserDetail(u.id)}
                          className="text-left underline decoration-dotted underline-offset-4 hover:text-bauhaus-blue"
                        >
                          {u.full_name}
                        </button>
                      </td>
                      <td className="p-3 font-mono text-xs">{u.email}</td>
                      <td className="p-3 text-center">
                        <span className="border border-bauhaus-foreground bg-gray-100 px-2 py-0.5 text-xs font-bold">
                          {u.target_level}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <span
                          className={`border px-2 py-0.5 text-xs font-extrabold uppercase ${
                            u.role === 'admin'
                              ? 'border-bauhaus-foreground bg-bauhaus-yellow text-black'
                              : 'border-gray-300 bg-gray-100 text-gray-700'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="p-3 text-center font-bold text-bauhaus-blue">{u.attempt_count} lần</td>
                      <td className="p-3 text-xs text-gray-600">{u.created_at}</td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleRole(u)}
                          className={`border-2 border-bauhaus-foreground px-2.5 py-1 text-xs font-bold shadow-hard transition ${
                            u.role === 'admin'
                              ? 'bg-gray-100 text-bauhaus-foreground hover:bg-red-100'
                              : 'bg-bauhaus-yellow text-black hover:brightness-95'
                          }`}
                        >
                          {u.role === 'admin' ? 'Hạ quyền User' : 'Thăng cấp Admin'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {userDetail && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 grid place-items-center bg-bauhaus-foreground/70 p-4"
          onClick={() => setUserDetail(null)}
        >
          <section
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto border-4 border-bauhaus-foreground bg-white p-6 shadow-hard-lg"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b-2 border-bauhaus-foreground pb-3">
              <div>
                <h2 className="text-xl font-bold">Hoạt động tài khoản</h2>
                <p className="mt-1 text-sm text-gray-600">{userDetail.full_name} · {userDetail.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setUserDetail(null)}
                className="border-2 border-bauhaus-foreground bg-bauhaus-red px-2 py-0.5 font-bold text-white shadow-hard"
                aria-label="Đóng"
              >
                ×
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              <div className="border-2 border-bauhaus-foreground bg-gray-50 p-3">
                <p className="text-xs font-bold uppercase text-gray-500">Mục tiêu</p>
                <p className="mt-1 text-xl font-black">{userDetail.target_level}</p>
              </div>
              <div className="border-2 border-bauhaus-foreground bg-gray-50 p-3">
                <p className="text-xs font-bold uppercase text-gray-500">Vai trò</p>
                <p className="mt-1 text-xl font-black uppercase">{userDetail.role}</p>
              </div>
              <div className="border-2 border-bauhaus-foreground bg-gray-50 p-3">
                <p className="text-xs font-bold uppercase text-gray-500">Đã nộp bài</p>
                <p className="mt-1 text-xl font-black">{userDetail.submissions.length}</p>
              </div>
              <div className="border-2 border-bauhaus-foreground bg-gray-50 p-3">
                <p className="text-xs font-bold uppercase text-gray-500">Ngày tham gia</p>
                <p className="mt-1 text-sm font-bold">{userDetail.created_at?.replace('T', ' ').slice(0, 16) || '—'}</p>
              </div>
            </div>

            <h3 className="mt-6 border-b-2 border-bauhaus-foreground pb-2 text-lg font-bold">Lịch sử hoạt động</h3>
            {loadingUserDetail ? (
              <p className="py-6 text-center text-gray-500">Đang tải...</p>
            ) : userDetail.submissions.length === 0 ? (
              <p className="py-6 text-center text-gray-500">Người dùng chưa có lần nộp bài nào.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b-2 border-bauhaus-foreground bg-gray-100">
                      <th className="p-3">Loại bài</th>
                      <th className="p-3">Kết quả</th>
                      <th className="p-3">Điểm</th>
                      <th className="p-3">Thời gian</th>
                      <th className="p-3">Ngày nộp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {userDetail.submissions.map((submission) => (
                      <tr key={submission.id} className="border-b border-gray-200">
                        <td className="p-3 font-bold uppercase">{submission.exam_type}</td>
                        <td className="p-3">{submission.correct_count}/{submission.total_questions} câu đúng</td>
                        <td className="p-3 font-black text-bauhaus-blue">{submission.score}%</td>
                        <td className="p-3">{Math.floor(submission.duration_seconds / 60)} phút</td>
                        <td className="p-3 text-xs text-gray-600">{submission.submitted_at?.replace('T', ' ').slice(0, 16) || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 5: FORM NHẬP THỦ CÔNG */}
      {activeTab === 'form' && (
        <form onSubmit={handleFormSubmit} className="space-y-4 border-2 border-bauhaus-foreground bg-white p-6 shadow-hard">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="block text-sm font-bold text-bauhaus-foreground">Cấp độ JLPT</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as JLPTLevel)}
                className="mt-1 w-full border-2 border-bauhaus-foreground p-2 font-medium focus:outline-none"
              >
                {['N1', 'N2', 'N3', 'N4', 'N5'].map((lvl) => (
                  <option key={lvl} value={lvl}>{lvl}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-bauhaus-foreground">Kỹ năng (Skill)</label>
              <select
                value={skill}
                onChange={(e) => {
                  const s = e.target.value as SkillType
                  setSkill(s)
                  setQType(QUESTION_TYPES[s][0].value)
                }}
                className="mt-1 w-full border-2 border-bauhaus-foreground p-2 font-medium focus:outline-none"
              >
                <option value="READING">Đọc hiểu (READING)</option>
                <option value="VOCAB">Từ vựng (VOCAB)</option>
                <option value="GRAMMAR">Ngữ pháp (GRAMMAR)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-bauhaus-foreground">Dạng câu hỏi</label>
              <select
                value={qType}
                onChange={(e) => setQType(e.target.value)}
                className="mt-1 w-full border-2 border-bauhaus-foreground p-2 font-medium focus:outline-none"
              >
                {QUESTION_TYPES[skill].map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
          </div>

          {(skill === 'READING' || qType === 'GRAMMAR_PASSAGE') && (
            <div className="space-y-3 rounded-none border-2 border-dashed border-bauhaus-foreground bg-gray-50 p-4">
              <h3 className="font-bold text-bauhaus-foreground">Thông tin đoạn văn đính kèm</h3>
              <div>
                <label className="block text-xs font-bold text-gray-700">Mã bài/đoạn văn (passage_id)</label>
                <input
                  type="text"
                  placeholder="VD: n3_grammar_passage_01"
                  value={passageId}
                  onChange={(e) => setPassageId(e.target.value)}
                  className="mt-1 w-full border-2 border-bauhaus-foreground p-2 text-sm focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700">Nội dung đoạn văn (passage_text)</label>
                <textarea
                  rows={6}
                  placeholder="Dán toàn bộ văn bản tiếng Nhật của đoạn văn vào đây..."
                  value={passageText}
                  onChange={(e) => setPassageText(e.target.value)}
                  className="mt-1 w-full border-2 border-bauhaus-foreground p-2 text-sm focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-bauhaus-foreground">Nội dung câu hỏi</label>
            <textarea
              rows={2}
              placeholder="VD: 雨が降らないうちに、早く帰宅した___がいい。"
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              className="mt-1 w-full border-2 border-bauhaus-foreground p-2 font-medium focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-bold text-bauhaus-foreground">Các đáp án (Chọn 1 đáp án đúng):</label>
            {options.map((opt, idx) => (
              <div key={opt.option_key} className="flex items-center gap-3">
                <input
                  type="radio"
                  name="correct_option"
                  checked={opt.is_correct}
                  onChange={() => {
                    const next = options.map((o, i) => ({ ...o, is_correct: i === idx }))
                    setOptions(next)
                  }}
                  className="h-5 w-5 cursor-pointer accent-bauhaus-red"
                  title="Chọn làm đáp án đúng"
                />
                <span className="w-6 font-bold">{opt.option_key}.</span>
                <input
                  type="text"
                  placeholder={`Đáp án ${opt.option_key}`}
                  value={opt.option_text}
                  onChange={(e) => {
                    const next = [...options]
                    next[idx].option_text = e.target.value
                    setOptions(next)
                  }}
                  className="w-full border-2 border-bauhaus-foreground p-2 text-sm focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="block text-sm font-bold text-bauhaus-foreground">Giải thích (Tiếng Việt)</label>
            <input
              type="text"
              placeholder="VD: Cấu trúc 〜たほうがいい dùng để đưa ra lời khuyên..."
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              className="mt-1 w-full border-2 border-bauhaus-foreground p-2 text-sm focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="border-2 border-bauhaus-foreground bg-bauhaus-red px-6 py-2.5 font-bold text-white shadow-hard transition active:translate-x-[2px] active:translate-y-[2px] disabled:opacity-50"
          >
            {loading ? 'Đang lưu...' : 'Lưu Câu Hỏi Vào Database'}
          </button>
        </form>
      )}

      {/* TAB 6: IMPORT FILE JSON */}
      {activeTab === 'json' && (
        <section className="space-y-4 border-2 border-bauhaus-foreground bg-white p-6 shadow-hard">
          <div>
            <label className="block text-sm font-bold text-bauhaus-foreground">Chọn file .json từ máy tính</label>
            <input
              type="file"
              accept=".json"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                const reader = new FileReader()
                reader.onload = (evt) => setJsonContent(evt.target?.result as string)
                reader.readAsText(file)
              }}
              className="mt-2 block w-full text-sm text-gray-500 file:mr-4 file:border-2 file:border-bauhaus-foreground file:bg-gray-100 file:px-4 file:py-2 file:font-bold file:text-bauhaus-foreground"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-bauhaus-foreground">Hoặc dán trực tiếp JSON vào đây:</label>
            <textarea
              rows={10}
              value={jsonContent}
              onChange={(e) => setJsonContent(e.target.value)}
              placeholder="[\n  {\n    &quot;jlpt_level&quot;: &quot;N3&quot;,\n    &quot;skill&quot;: &quot;GRAMMAR&quot;,\n    ...\n  }\n]"
              className="mt-2 w-full font-mono text-xs border-2 border-bauhaus-foreground p-3 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleImportJson}
            disabled={loading}
            className="border-2 border-bauhaus-foreground bg-bauhaus-blue px-6 py-2.5 font-bold text-white shadow-hard transition active:translate-x-[2px] active:translate-y-[2px] disabled:opacity-50"
          >
            {loading ? 'Đang import...' : 'Nạp Toàn Bộ Vào Database'}
          </button>
        </section>
      )}

      {/* DETAIL MODAL */}
      {detailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[85vh] w-full max-w-3xl overflow-y-auto border-4 border-bauhaus-foreground bg-white p-6 shadow-hard">
            <div className="flex items-start justify-between border-b-2 border-bauhaus-foreground pb-3">
              <div>
                <span className="border border-bauhaus-foreground bg-bauhaus-yellow px-2 py-0.5 text-xs font-bold">
                  {detailModal.jlpt_level}
                </span>
                <h2 className="mt-1 text-lg font-bold text-bauhaus-foreground">{detailModal.title}</h2>
                <p className="text-xs text-gray-500 font-mono">Mã bài: {detailModal.source_url}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="border-2 border-bauhaus-foreground bg-bauhaus-red px-3 py-1 font-bold text-white shadow-hard"
              >
                Đóng
              </button>
            </div>

            <div className="my-4 max-h-60 overflow-y-auto rounded bg-gray-50 p-4 text-sm leading-relaxed border border-gray-300">
              <h4 className="mb-2 font-bold text-gray-700">Nội dung bài đọc:</h4>
              <p className="whitespace-pre-line">{detailModal.clean_content}</p>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-bauhaus-foreground border-b pb-1">
                Danh sách câu hỏi ({detailModal.questions.length})
              </h3>
              {detailModal.questions.map((q, idx) => (
                <div key={q.id} className="border-2 border-gray-200 p-3">
                  <p className="font-bold text-sm">Câu {idx + 1}: {q.question_text}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                    {q.options.map((opt) => (
                      <div
                        key={opt.option_key}
                        className={`p-2 border ${
                          opt.is_correct
                            ? 'border-green-600 bg-green-50 font-bold text-green-800'
                            : 'border-gray-200'
                        }`}
                      >
                        {opt.option_key}. {opt.option_text} {opt.is_correct && '✓ (Đáp án đúng)'}
                      </div>
                    ))}
                  </div>
                  {q.explanation && (
                    <p className="mt-2 text-xs italic text-gray-600">Giải thích: {q.explanation}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
        </main>
      </div>
    </div>
  )
}
