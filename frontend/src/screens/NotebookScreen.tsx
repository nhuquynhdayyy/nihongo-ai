import { useEffect, useState } from 'react'
import { apiClient } from '../lib/apiClient'

interface NotebookEntry {
  id: string
  vocab_word: string
  vocab_reading: string | null
  vocab_meaning: string | null
  jlpt_level: string | null
  is_memorized: boolean
  created_at: string
}

interface NotebookResponse {
  items: NotebookEntry[]
  total: number
  page: number
  page_size: number
}

export default function NotebookScreen() {
  const [items, setItems] = useState<NotebookEntry[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 10
  const [jlptLevel, setJlptLevel] = useState<string>('ALL')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const token = localStorage.getItem('access_token')

  const fetchNotebook = async () => {
    if (!token) return
    setLoading(true)
    setError(null)
    try {
      const params: Record<string, unknown> = {
        page,
        page_size: pageSize,
      }
      if (jlptLevel !== 'ALL') {
        params.jlpt_level = jlptLevel
      }
      const res = await apiClient.get<NotebookResponse>('/api/notebook', { params })
      setItems(res.data.items)
      setTotal(res.data.total)
    } catch (err: unknown) {
      console.error(err)
      setError('Không thể tải sổ tay từ vựng. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchNotebook()
  }, [page, jlptLevel, token])

  useEffect(() => {
    if (!toastMessage) return
    const timer = setTimeout(() => {
      setToastMessage(null)
    }, 3000)
    return () => clearTimeout(timer)
  }, [toastMessage])

  const handleDelete = async (id: string, word: string) => {
    try {
      await apiClient.delete(`/api/notebook/${id}`)
      setToastMessage(`Đã xóa "${word}" khỏi sổ tay.`)
      fetchNotebook()
    } catch (err) {
      console.error(err)
      setToastMessage(`Xóa từ "${word}" thất bại.`)
    }
  }

  const handleToggleMemorized = async (id: string) => {
    try {
      const res = await apiClient.patch<NotebookEntry>(`/api/notebook/${id}/toggle-memorized`)
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, is_memorized: res.data.is_memorized } : item))
      )
    } catch (err) {
      console.error(err)
      alert('Cập nhật trạng thái thất bại.')
    }
  }

  if (!token) {
    return (
      <section className="border-2 border-bauhaus-foreground bg-white p-8 text-center shadow-hard">
        <h2 className="text-xl font-bold text-bauhaus-foreground">Vui lòng đăng nhập</h2>
        <p className="mt-2 text-sm text-slate-600">Bạn cần đăng nhập để xem và quản lý Sổ tay từ vựng cá nhân.</p>
      </section>
    )
  }

  const totalPages = Math.ceil(total / pageSize)

  return (
    <section className="space-y-6">
      {/* Header & Bộ lọc */}
      <div className="border-2 border-bauhaus-foreground bg-white p-5 shadow-hard sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-bauhaus-foreground">📖 Sổ tay từ vựng của tôi</h2>
            <p className="mt-1 text-sm text-slate-600">Tổng số: {total} từ vựng đã lưu</p>
          </div>

          {/* Lọc cấp độ JLPT */}
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-bauhaus-foreground">Cấp độ:</span>
            <select
              value={jlptLevel}
              onChange={(e) => {
                setJlptLevel(e.target.value)
                setPage(1)
              }}
              className="border-2 border-bauhaus-foreground bg-bauhaus-yellow px-3 py-1.5 text-sm font-bold shadow-hard focus:outline-none"
            >
              <option value="ALL">Tất cả cấp độ</option>
              <option value="N5">N5</option>
              <option value="N4">N4</option>
              <option value="N3">N3</option>
              <option value="N2">N2</option>
              <option value="N1">N1</option>
            </select>
          </div>
        </div>
      </div>

      {/* Thông báo Toast */}
      {toastMessage && (
        <div className="flex items-center justify-between border-2 border-bauhaus-foreground bg-bauhaus-yellow px-4 py-3 font-bold text-bauhaus-foreground shadow-hard">
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="border-2 border-bauhaus-red bg-rose-50 p-4 text-bauhaus-red shadow-hard">
          {error}
        </div>
      )}

      {/* Loading state */}
      {loading && (
        <div className="border-2 border-bauhaus-foreground bg-white p-8 text-center text-slate-600 shadow-hard">
          Đang tải sổ tay từ vựng...
        </div>
      )}

      {/* Empty state */}
      {!loading && items.length === 0 && (
        <div className="border-2 border-dashed border-bauhaus-foreground bg-white p-8 text-center shadow-hard">
          <p className="text-base text-slate-600">Chưa có từ vựng nào trong sổ tay.</p>
          <p className="mt-1 text-sm text-slate-500">Hãy sang trang "Tra cứu" để tra từ và bấm "Thêm vào Sổ tay".</p>
        </div>
      )}

      {/* Danh sách từ vựng */}
      {!loading && items.length > 0 && (
        <div className="grid gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className={`border-2 border-bauhaus-foreground bg-white p-4 shadow-hard transition sm:p-5 ${
                item.is_memorized ? 'bg-slate-50 opacity-80' : ''
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-2xl font-bold text-bauhaus-foreground">{item.vocab_word}</h3>
                    {item.jlpt_level && (
                      <span className="border border-bauhaus-foreground bg-bauhaus-blue px-2 py-0.5 text-xs font-bold text-white">
                        {item.jlpt_level}
                      </span>
                    )}
                    {item.is_memorized && (
                      <span className="border border-emerald-800 bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                        ✓ Đã thuộc
                      </span>
                    )}
                  </div>

                  {item.vocab_reading && (
                    <p className="mt-1 text-sm font-medium text-slate-600">{item.vocab_reading}</p>
                  )}
                  {item.vocab_meaning && (
                    <p className="mt-2 text-base text-slate-800">{item.vocab_meaning}</p>
                  )}
                  <p className="mt-2 text-xs text-slate-400">
                    Đã lưu: {new Date(item.created_at).toLocaleDateString('vi-VN')}
                  </p>
                </div>

                {/* Nút thao tác */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleMemorized(item.id)}
                    className={`border-2 border-bauhaus-foreground px-3 py-1.5 text-xs font-bold shadow-hard transition ${
                      item.is_memorized
                        ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                        : 'bg-bauhaus-yellow text-bauhaus-foreground hover:bg-yellow-300'
                    }`}
                  >
                    {item.is_memorized ? '✓ Đã thuộc' : 'Đánh dấu đã thuộc'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(item.id, item.vocab_word)}
                    className="border-2 border-bauhaus-foreground bg-white px-3 py-1.5 text-xs font-bold text-bauhaus-red shadow-hard transition hover:bg-rose-50"
                  >
                    Xóa
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Phân trang */}
      {!loading && totalPages > 1 && (
        <div className="flex items-center justify-between border-2 border-bauhaus-foreground bg-white p-4 shadow-hard">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="border-2 border-bauhaus-foreground bg-bauhaus-muted px-4 py-2 text-sm font-bold shadow-hard disabled:opacity-40"
          >
            ← Trang trước
          </button>
          <span className="text-sm font-bold text-bauhaus-foreground">
            Trang {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="border-2 border-bauhaus-foreground bg-bauhaus-muted px-4 py-2 text-sm font-bold shadow-hard disabled:opacity-40"
          >
            Trang sau →
          </button>
        </div>
      )}
    </section>
  )
}
