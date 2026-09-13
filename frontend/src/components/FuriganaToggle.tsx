interface FuriganaToggleProps {
  enabled: boolean
  onToggle: () => void
}

export default function FuriganaToggle({ enabled, onToggle }: FuriganaToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={enabled}
      className={`bauhaus-focus border-2 border-bauhaus-foreground px-3 py-2 text-sm font-bold shadow-hard transition duration-200 ${enabled ? 'bg-bauhaus-blue text-white' : 'bg-bauhaus-muted text-bauhaus-foreground'}`}
      onClick={onToggle}
    >
      {enabled ? 'Ẩn Furigana' : 'Hiện Furigana'}
    </button>
  )
}
