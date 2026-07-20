import { ReactNode, CSSProperties } from 'react'

interface Props {
  onClick: () => void
  disabled?: boolean
  loading?: boolean
  variant?: 'primary' | 'danger' | 'success' | 'ghost'
  children: ReactNode
  style?: CSSProperties
  fullWidth?: boolean
}

const variants = {
  primary: {
    bg: 'linear-gradient(135deg, #1d4ed8, #2563eb)',
    border: 'rgba(96,165,250,0.4)',
    shadow: '0 4px 14px rgba(37,99,235,0.5)',
    hoverBg: 'linear-gradient(135deg, #1e40af, #1d4ed8)',
  },
  danger: {
    bg: 'linear-gradient(135deg, #b91c1c, #dc2626)',
    border: 'rgba(248,113,113,0.4)',
    shadow: '0 4px 14px rgba(239,68,68,0.4)',
    hoverBg: 'linear-gradient(135deg, #991b1b, #b91c1c)',
  },
  success: {
    bg: 'linear-gradient(135deg, #15803d, #16a34a)',
    border: 'rgba(74,222,128,0.4)',
    shadow: '0 4px 14px rgba(34,197,94,0.4)',
    hoverBg: 'linear-gradient(135deg, #166534, #15803d)',
  },
  ghost: {
    bg: 'rgba(30,58,138,0.3)',
    border: 'rgba(59,130,246,0.3)',
    shadow: 'none',
    hoverBg: 'rgba(30,58,138,0.5)',
  },
}

export default function Button({ onClick, disabled, loading, variant = 'primary', children, style, fullWidth }: Props) {
  const v = variants[variant]
  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: '11px 22px',
        borderRadius: 10,
        border: `1px solid ${v.border}`,
        background: disabled || loading ? 'rgba(55,65,81,0.5)' : v.bg,
        color: disabled || loading ? 'var(--gray-500)' : '#fff',
        fontSize: 14,
        fontWeight: 600,
        fontFamily: 'var(--font-sans)',
        cursor: disabled || loading ? 'not-allowed' : 'pointer',
        boxShadow: disabled || loading ? 'none' : v.shadow,
        transition: 'all 0.2s',
        width: fullWidth ? '100%' : undefined,
        ...style,
      }}
    >
      {loading && (
        <span
          style={{
            width: 14,
            height: 14,
            border: '2px solid rgba(255,255,255,0.3)',
            borderTopColor: '#fff',
            borderRadius: '50%',
            display: 'inline-block',
            animation: 'spin 0.7s linear infinite',
          }}
        />
      )}
      {children}
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </button>
  )
}
