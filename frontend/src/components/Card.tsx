import { ReactNode } from 'react'

interface Props {
  title: string
  icon: ReactNode
  children: ReactNode
  accent?: 'blue' | 'green' | 'red' | 'amber'
  glow?: boolean
}

const accentColors = {
  blue:  { border: 'rgba(59,130,246,0.35)',  glow: 'rgba(59,130,246,0.15)',  header: 'var(--blue-600)'  },
  green: { border: 'rgba(34,197,94,0.35)',   glow: 'rgba(34,197,94,0.12)',   header: 'var(--green-600)' },
  red:   { border: 'rgba(239,68,68,0.4)',    glow: 'rgba(239,68,68,0.12)',   header: '#dc2626'          },
  amber: { border: 'rgba(245,158,11,0.35)',  glow: 'rgba(245,158,11,0.12)',  header: '#d97706'          },
}

export default function Card({ title, icon, children, accent = 'blue', glow = false }: Props) {
  const c = accentColors[accent]
  return (
    <div
      style={{
        background: 'rgba(15,32,68,0.75)',
        backdropFilter: 'blur(12px)',
        border: `1px solid ${c.border}`,
        borderRadius: 16,
        overflow: 'hidden',
        boxShadow: glow
          ? `0 0 32px ${c.glow}, 0 8px 32px rgba(0,0,0,0.4)`
          : '0 4px 24px rgba(0,0,0,0.3)',
        transition: 'box-shadow 0.4s',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '14px 20px',
          borderBottom: `1px solid ${c.border}`,
          background: `linear-gradient(90deg, ${c.glow}, transparent)`,
        }}
      >
        <span style={{ fontSize: 18 }}>{icon}</span>
        <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--blue-300)' }}>
          {title}
        </span>
      </div>
      {/* Body */}
      <div style={{ padding: '20px' }}>{children}</div>
    </div>
  )
}
