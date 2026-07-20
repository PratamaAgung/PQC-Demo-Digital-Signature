interface Props {
  step: number
  label: string
  active: boolean
  done: boolean
}

export default function StepBadge({ step, label, active, done }: Props) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        opacity: active || done ? 1 : 0.4,
        transition: 'opacity 0.4s',
      }}
    >
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: '50%',
          background: done
            ? 'var(--green-500)'
            : active
            ? 'var(--blue-600)'
            : 'var(--blue-900)',
          border: `2px solid ${done ? 'var(--green-400)' : active ? 'var(--blue-400)' : 'var(--blue-800)'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 13,
          fontWeight: 700,
          color: '#fff',
          flexShrink: 0,
          transition: 'background 0.4s, border-color 0.4s',
          boxShadow: active ? '0 0 12px rgba(59,130,246,0.5)' : done ? '0 0 10px rgba(34,197,94,0.4)' : 'none',
        }}
      >
        {done ? '✓' : step}
      </div>
      <span style={{ fontSize: 13, fontWeight: 600, color: active ? 'var(--blue-300)' : done ? 'var(--green-400)' : 'var(--gray-400)' }}>
        {label}
      </span>
    </div>
  )
}
