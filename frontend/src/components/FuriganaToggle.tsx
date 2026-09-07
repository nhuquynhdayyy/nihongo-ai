interface FuriganaToggleProps {
  enabled: boolean
  onToggle: () => void
}

export default function FuriganaToggle({ enabled, onToggle }: FuriganaToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={enabled}
      className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
      onClick={onToggle}
    >
      {enabled ? 'Ẩn Furigana' : 'Hiện Furigana'}
    </button>
  )
}
