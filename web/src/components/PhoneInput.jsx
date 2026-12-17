/**
 * Indian mobile number input: digits only, exactly 10, starting with 6-9.
 * Typing letters/symbols does nothing; pasting "+91 98765-43210" or "098765 43210" keeps the 10 digits.
 */
export function cleanPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '')
  if (d.length > 10 && (d.startsWith('91') || d.startsWith('0'))) d = d.slice(-10)
  return d.slice(0, 10)
}

export function phoneProblem(p) {
  if (!p) return ''
  if (!/^[6-9]/.test(p)) return 'Must start with 6, 7, 8 or 9'
  if (p.length < 10) return `${10 - p.length} more digit${10 - p.length === 1 ? '' : 's'} needed`
  return ''
}

export default function PhoneInput({ value, onChange, className = 'field', showHint = true, ...rest }) {
  const problem = phoneProblem(value)
  return (
    <span className="phone-input">
      <input
        {...rest}
        className={`${className} ${problem ? 'invalid' : ''}`}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        pattern="[6-9][0-9]{9}"
        maxLength={10}
        value={value}
        onChange={(e) => onChange(cleanPhone(e.target.value))}
        onPaste={(e) => {
          e.preventDefault()
          onChange(cleanPhone(e.clipboardData.getData('text')))
        }}
        onKeyDown={(e) => {
          // Block non-digit characters; allow shortcuts and navigation keys.
          if (e.key.length === 1 && !/\d/.test(e.key) && !e.ctrlKey && !e.metaKey) e.preventDefault()
          rest.onKeyDown?.(e)
        }}
      />
      {showHint && problem && <span className="phone-hint">{problem}</span>}
    </span>
  )
}
