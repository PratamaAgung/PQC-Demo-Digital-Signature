import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { RegisterResponse } from './api'
import AccountScreen, { SignedDoc } from './screens/AccountScreen'
import HackerScreen from './screens/HackerScreen'
import ValidatorScreen from './screens/ValidatorScreen'

type Screen = 'account' | 'hacker' | 'validator'

const NAV = [
  { key: 'account'   as Screen, icon: '🏛️', label: 'CTO Account',       sub: 'Register · Upload · Sign',    color: 'rgba(37,99,235,0.3)',    border: 'rgba(59,130,246,0.5)'  },
  { key: 'hacker'    as Screen, icon: '💀', label: 'Hacker Console',     sub: "Shor's Attack · Forge Docs",  color: 'rgba(185,28,28,0.35)',   border: 'rgba(239,68,68,0.55)'  },
  { key: 'validator' as Screen, icon: '🔍', label: 'Signature Verifier', sub: 'Upload · Inspect · Verdict',  color: 'rgba(5,150,105,0.2)',    border: 'rgba(5,150,105,0.5)'   },
]

export default function App() {
  const [screen, setScreen]     = useState<Screen>('account')
  const [account, setAccount]   = useState<RegisterResponse | null>(null)
  const [signedDocs, setSignedDocs] = useState<SignedDoc[]>([])

  const handleSigned = (doc: SignedDoc) =>
    setSignedDocs(prev => [...prev.filter(d => d.isForged !== doc.isForged), doc])

  const keyRecovered = signedDocs.some(d => d.isForged)
  const hasCtoDoc    = signedDocs.some(d => !d.isForged)

  // Flow-step state for breadcrumb
  const steps = [
    { label: 'Register CTO',    done: !!account },
    { label: 'Sign a Document', done: hasCtoDoc  },
    { label: 'Quantum Attack',  done: keyRecovered },
    { label: 'Forge Document',  done: keyRecovered && signedDocs.some(d => d.isForged) },
    { label: 'Verify Both',     done: false },
  ]

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'linear-gradient(135deg, #0a1628 0%, #0c1f3f 50%, #091525 100%)' }}>

      {/* ── Top nav ── */}
      <header style={{ background: 'rgba(8,16,34,0.97)', backdropFilter: 'blur(16px)', borderBottom: '1px solid rgba(59,130,246,0.12)', padding: '0 32px', position: 'sticky', top: 0, zIndex: 200, flexShrink: 0 }}>
        <div style={{ maxWidth: 1300, margin: '0 auto', display: 'flex', alignItems: 'center', height: 62, gap: 8 }}>

          {/* Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginRight: 16, flexShrink: 0 }}>
            <div style={{ width: 36, height: 36, borderRadius: 9, background: 'linear-gradient(135deg,#1d4ed8,#3b82f6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, boxShadow: '0 0 12px rgba(59,130,246,0.45)' }}>🔐</div>
            <div>
              <p style={{ fontSize: 14, fontWeight: 800, color: '#fff', lineHeight: 1 }}>PQC Demo</p>
              <p style={{ fontSize: 9.5, color: 'var(--blue-400)', fontWeight: 500 }}>Danantara · Post-Quantum Cryptography</p>
            </div>
          </div>

          {/* Screen tabs */}
          <div style={{ display: 'flex', gap: 4, flex: 1 }}>
            {NAV.map((n, idx) => {
              const active = screen === n.key
              const hasDot = (n.key === 'account' && !!account) || (n.key === 'hacker' && keyRecovered) || (n.key === 'validator' && signedDocs.length > 0)
              return (
                <button key={n.key} onClick={() => setScreen(n.key)} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 18px', borderRadius: 9, border: `1px solid ${active ? n.border : 'transparent'}`, background: active ? n.color : 'transparent', cursor: 'pointer', transition: 'all 0.18s', position: 'relative' }}>
                  <span style={{ fontSize: 16 }}>{n.icon}</span>
                  <div style={{ textAlign: 'left' }}>
                    <p style={{ fontSize: 12, fontWeight: 700, color: active ? '#fff' : 'var(--gray-500)', lineHeight: 1.1 }}>{idx + 1}. {n.label}</p>
                    <p style={{ fontSize: 9.5, color: active ? 'var(--gray-400)' : 'var(--gray-700)' }}>{n.sub}</p>
                  </div>
                  {hasDot && <span style={{ position: 'absolute', top: 5, right: 5, width: 7, height: 7, borderRadius: '50%', background: n.key === 'hacker' ? 'var(--red-400)' : 'var(--green-400)', boxShadow: `0 0 6px ${n.key === 'hacker' ? 'rgba(239,68,68,0.8)' : 'rgba(34,197,94,0.8)'}` }} />}
                </button>
              )
            })}
          </div>

          {/* Status pills */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <Chip icon={account ? '✓' : '○'} label={account ? account.full_name.split(' ')[0] : 'No Account'} ok={!!account} />
            <Chip icon={keyRecovered ? '🔓' : '🔒'} label={keyRecovered ? 'Key Stolen' : 'Key Safe'} ok={!keyRecovered} warn={keyRecovered} />
            <Chip icon={signedDocs.length > 0 ? String(signedDocs.length) : '○'} label={`${signedDocs.length} doc${signedDocs.length !== 1 ? 's' : ''}`} ok={signedDocs.length > 0} />
          </div>
        </div>
      </header>

      {/* ── Flow breadcrumb ── */}
      <div style={{ background: 'rgba(8,16,34,0.8)', borderBottom: '1px solid rgba(59,130,246,0.07)', padding: '7px 32px', flexShrink: 0 }}>
        <div style={{ maxWidth: 1300, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ fontSize: 9.5, color: 'var(--gray-700)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginRight: 6, flexShrink: 0 }}>Demo Flow:</span>
          {steps.map((s, i) => (
            <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, color: s.done ? 'var(--green-400)' : 'var(--gray-600)' }}>
                <span style={{ width: 15, height: 15, borderRadius: '50%', background: s.done ? 'rgba(34,197,94,0.2)' : 'rgba(55,65,81,0.4)', border: `1px solid ${s.done ? 'rgba(34,197,94,0.5)' : 'rgba(75,85,99,0.4)'}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 8, fontWeight: 700, color: s.done ? 'var(--green-400)' : 'var(--gray-600)', flexShrink: 0 }}>
                  {s.done ? '✓' : i + 1}
                </span>
                {s.label}
              </span>
              {i < steps.length - 1 && <span style={{ color: 'var(--gray-800)', fontSize: 10, margin: '0 2px' }}>›</span>}
            </span>
          ))}
        </div>
      </div>

      {/* ── Main ── */}
      <main style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <AnimatePresence mode="wait">
          <motion.div key={screen} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }} style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            {screen === 'account' && (
              <AccountScreen account={account} onRegistered={setAccount} onSigned={handleSigned} />
            )}
            {screen === 'hacker' && (
              <HackerScreen account={account} signedDocs={signedDocs} onForged={handleSigned} />
            )}
            {screen === 'validator' && (
              <ValidatorScreen account={account} availableDocs={signedDocs} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* ── Footer ── */}
      <footer style={{ background: 'rgba(8,16,34,0.95)', borderTop: '1px solid rgba(245,158,11,0.12)', padding: '7px 32px', flexShrink: 0 }}>
        <div style={{ maxWidth: 1300, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 11 }}>⚠️</span>
          <p style={{ fontSize: 10, color: 'var(--gray-700)', lineHeight: 1.4 }}>
            <strong style={{ color: 'var(--amber-400)' }}>Educational Demo Only</strong> — Uses a ~32-bit RSA key. Production systems use 2048–4096 bit keys unbreakable by classical computers.
            Quantum threat via Shor's Algorithm is forward-looking. PQC migration: <strong style={{ color: 'var(--blue-400)' }}>CRYSTALS-Dilithium · FALCON · SPHINCS+</strong>
          </p>
        </div>
      </footer>
    </div>
  )
}

function Chip({ icon, label, ok, warn }: { icon: string; label: string; ok?: boolean; warn?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '3px 9px', borderRadius: 6, background: warn ? 'rgba(185,28,28,0.2)' : ok ? 'rgba(34,197,94,0.1)' : 'rgba(55,65,81,0.25)', border: `1px solid ${warn ? 'rgba(239,68,68,0.35)' : ok ? 'rgba(34,197,94,0.3)' : 'rgba(55,65,81,0.35)'}`, fontSize: 10, fontWeight: 600, color: warn ? 'var(--red-400)' : ok ? 'var(--green-400)' : 'var(--gray-600)' }}>
      <span>{icon}</span><span>{label}</span>
    </div>
  )
}
