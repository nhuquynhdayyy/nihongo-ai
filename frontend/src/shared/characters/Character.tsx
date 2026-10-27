import './characters.css'

export type Animal = 'panda' | 'cat' | 'fox' | 'turtle'
export type CharacterState = 'idle' | 'run' | 'happy' | 'dizzy'

export function Character({ animal, state = 'idle', size = 'md' }: { animal: Animal; state?: CharacterState; size?: 'sm' | 'md' | 'lg' }) {
  const happy = animal === 'panda' && state === 'happy'
  const dizzy = animal === 'panda' && state === 'dizzy'
  return <span className={`character character-${animal} character-${state} character-${size}`} role="img" aria-label={`${animal} ${state}`}>
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <ellipse className="character-shadow" cx="50" cy="94" rx="34" ry="5" />
      <ellipse className="panda-arm" cx="25" cy="68" rx="10" ry="16" transform="rotate(20 25 68)" />
      <ellipse className="panda-arm" cx="75" cy="68" rx="10" ry="16" transform="rotate(-20 75 68)" />
      <circle className="panda-ear" cx="25" cy="23" r="15" /><circle className="panda-ear-center" cx="25" cy="23" r="7" />
      <circle className="panda-ear" cx="75" cy="23" r="15" /><circle className="panda-ear-center" cx="75" cy="23" r="7" />
      <ellipse className="panda-foot" cx="33" cy="86" rx="14" ry="8" /><ellipse className="panda-foot" cx="67" cy="86" rx="14" ry="8" />
      <ellipse className="panda-body" cx="50" cy="68" rx="29" ry="25" />
      <circle className="panda-face" cx="50" cy="43" r="31" />
      <ellipse className="panda-eye-patch" cx="38" cy="43" rx="9.5" ry="11.5" transform="rotate(18 38 43)" />
      <ellipse className="panda-eye-patch" cx="62" cy="43" rx="9.5" ry="11.5" transform="rotate(-18 62 43)" />
      {happy ? <g className="panda-expression panda-expression-happy" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round"><path d="M32 44 Q38 35 44 44" /><path d="M56 44 Q62 35 68 44" /></g> : dizzy ? <g className="panda-expression panda-expression-dizzy" fill="none" stroke="#fff" strokeWidth="2.7" strokeLinecap="round"><path d="M34 39 L42 47 M42 39 L34 47 M58 39 L66 47 M66 39 L58 47" /></g> : <g className="panda-expression panda-expression-idle"><circle cx="38" cy="42" r="4.7" fill="#fff" /><circle cx="38" cy="42" r="2.3" fill="#292522" /><circle cx="37" cy="41" r=".9" fill="#fff" /><circle cx="62" cy="42" r="4.7" fill="#fff" /><circle cx="62" cy="42" r="2.3" fill="#292522" /><circle cx="61" cy="41" r=".9" fill="#fff" /></g>}
      <ellipse className="panda-blush" cx="27" cy="55" rx="6" ry="4" /><ellipse className="panda-blush" cx="73" cy="55" rx="6" ry="4" />
      <ellipse className="panda-nose" cx="50" cy="53" rx="4.2" ry="3" />
      {happy ? <g className="panda-expression-happy-mouth"><path d="M44 58 Q50 56 56 58 Q55 68 50 68 Q45 68 44 58Z" fill="#c94f5a" stroke="#292522" strokeWidth="1.5" /><path d="M47 64 Q50 62 53 64 Q50 68 47 64Z" fill="#f59a92" /></g> : dizzy ? <path className="panda-mouth" d="M44 63 Q50 56 56 63" /> : <path className="panda-mouth" d="M44 58 Q47 62 50 59 Q53 62 56 58" />}
      {happy && <g className="panda-bamboo"><rect x="34" y="70" width="32" height="8" rx="3" /><path d="M44 70v8M56 70v8" /><path d="M65 71q8-8 11-5-3 7-11 7" /><circle className="panda-bamboo-paw" cx="34" cy="74" r="4.5" /><circle className="panda-bamboo-paw" cx="66" cy="74" r="4.5" /></g>}
    </svg>
  </span>
}
