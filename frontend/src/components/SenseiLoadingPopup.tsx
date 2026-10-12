interface SenseiLoadingPopupProps {
  open: boolean
}

export default function SenseiLoadingPopup({ open }: SenseiLoadingPopupProps) {
  if (!open) return null

  return (
    <div className="sensei-overlay" role="alertdialog" aria-modal="true" aria-live="polite" aria-label="Sensei đang tìm ví dụ">
      <div className="sensei-box">
        <div className="sensei-stage">
          <svg viewBox="0 0 200 240" aria-hidden="true">
            <defs>
              <pattern id="sensei-stripes" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="5" height="10" fill="#111" opacity=".06" />
              </pattern>
              <clipPath id="sensei-lens-clip"><circle cx="168" cy="74" r="24" /></clipPath>
            </defs>
            <rect width="200" height="240" fill="url(#sensei-stripes)" />
            <g className="sensei-float" fontWeight="900" fill="#111" opacity=".22" fontSize="24">
              <text x="14" y="52">文</text>
              <text x="30" y="108" fontSize="18">語</text>
              <text x="12" y="160" fontSize="20">日</text>
            </g>
            <g transform="translate(120 12)">
              <rect x="4" y="4" width="62" height="44" fill="#111" />
              <rect width="62" height="44" fill="#fff" stroke="#111" strokeWidth="3" />
              <text x="31" y="34" fontSize="26" fontWeight="900" textAnchor="middle">例</text>
            </g>
            <g className="sensei-arm">
              <path d="M146 186 L164 142" stroke="#111" strokeWidth="26" strokeLinecap="round" />
              <path d="M146 186 L164 142" stroke="#1f3fd1" strokeWidth="20" strokeLinecap="round" />
              <line x1="166" y1="124" x2="168" y2="98" stroke="#111" strokeWidth="10" strokeLinecap="round" />
              <line x1="166" y1="124" x2="168" y2="98" stroke="#8a5a2b" strokeWidth="5" strokeLinecap="round" />
              <circle cx="166" cy="130" r="10" fill="#f6d2ae" stroke="#111" strokeWidth="3" />
              <circle cx="168" cy="74" r="24" fill="#bfe3ff" fillOpacity=".5" />
              <g clipPath="url(#sensei-lens-clip)"><text x="168" y="86" fontSize="34" fontWeight="900" textAnchor="middle">文</text></g>
              <circle cx="168" cy="74" r="24" fill="none" stroke="#111" strokeWidth="6" />
              <path className="sensei-spark" d="M190 40 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5-6 -6-2.5 6-2.5 Z" fill="#fff" stroke="#111" strokeWidth="1.5" />
            </g>
            <g className="sensei-body">
              <path d="M22 240 C24 190 58 168 88 166 L112 166 C142 168 176 190 178 240 Z" fill="#1f3fd1" stroke="#111" strokeWidth="3" />
              <path d="M86 166 L100 208 L114 166 Z" fill="#fff" stroke="#111" strokeWidth="3" />
              <path d="M93 166 L100 190 L107 166 Z" fill="#d92b2b" stroke="#111" strokeWidth="2.5" />
            </g>
            <g className="sensei-head">
              <circle cx="66" cy="130" r="7" fill="#f6d2ae" stroke="#111" strokeWidth="3" />
              <circle cx="134" cy="130" r="7" fill="#f6d2ae" stroke="#111" strokeWidth="3" />
              <ellipse cx="100" cy="122" rx="34" ry="38" fill="#f6d2ae" stroke="#111" strokeWidth="3" />
              <path d="M65 118 C58 76 92 66 110 70 C132 72 142 94 135 118 C130 102 120 92 104 90 C88 96 76 104 65 118 Z" fill="#111" />
              <circle cx="86" cy="122" r="11" fill="#fff" stroke="#111" strokeWidth="3.5" />
              <circle cx="114" cy="122" r="11" fill="#fff" stroke="#111" strokeWidth="3.5" />
              <path d="M96 120 Q100 117 104 120" fill="none" stroke="#111" strokeWidth="3" />
              <g className="sensei-eyes"><circle cx="86" cy="123" r="4.5" /><circle cx="114" cy="123" r="4.5" /></g>
              <path d="M91 146 Q100 153 109 145" fill="none" stroke="#111" strokeWidth="3" strokeLinecap="round" />
            </g>
          </svg>
        </div>
        <p className="sensei-text">Sensei đang tìm ví dụ…</p>
        <p className="sensei-sub">Đang lật sách ngữ pháp và chọn câu phù hợp…</p>
      </div>
    </div>
  )
}
