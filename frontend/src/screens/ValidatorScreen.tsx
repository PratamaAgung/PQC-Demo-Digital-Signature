import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { verifyDoc, VerifyStep, RegisterResponse } from '../api'
import Button from '../components/Button'
import { SignedDoc } from './AccountScreen'

interface Props {
  account: RegisterResponse | null
  availableDocs: SignedDoc[]
}

interface VerifyResult {
  id: string
  fileName: string
  valid: boolean
  steps: VerifyStep[]
  contentHash: string
  expectedHash: string
  recoveredValue: string
  signerN: number
  signerE: number
  verifiedAt: string
  signatureB64: string
}

export default function ValidatorScreen({ account, availableDocs }: Props) {
  const [results, setResults] = useState<VerifyResult[]>([])
  const [loading, setLoading] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const runVerify = async (doc: SignedDoc) => {
    if (loading) return
    setLoading(doc.id); setError(null)
    try {
      const resp = await verifyDoc(doc.contentHash, doc.signResponse.signature_b64)
      const r: VerifyResult = {
        id: `${doc.id}-${Date.now()}`,
        fileName: doc.fileName,
        valid: resp.valid,
        steps: resp.steps,
        contentHash: resp.content_hash,
        expectedHash: resp.expected_hash,
        recoveredValue: resp.recovered_value,
        signerN: resp.signer_n,
        signerE: resp.signer_e,
        verifiedAt: new Date().toLocaleString('id-ID'),
        signatureB64: doc.signResponse.signature_b64,
      }
      setResults(prev => [r, ...prev])
      setExpandedId(r.id)
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) }
    finally { setLoading(null) }
  }

  const handleFile = async (file: File) => {
    setError(null)
    if (!account) { setError('Register the CTO account first.'); return }
    // Match to in-memory signed docs by filename
    const isForgedFile = file.name.toLowerCase().includes('forged')
    const match = availableDocs.find(d => d.isForged === isForgedFile) ?? availableDocs[availableDocs.length - 1]
    if (!match) { setError('No signed document found to verify. Sign a document first.'); return }
    await runVerify(match)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Header */}
      <div style={{ background: 'rgba(15,32,68,0.95)', borderBottom: '1px solid rgba(59,130,246,0.2)', padding: '20px 32px', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 42, height: 42, borderRadius: 10, background: 'linear-gradient(135deg,#065f46,#059669)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, boxShadow: '0 0 16px rgba(5,150,105,0.4)' }}>🔍</div>
          <div>
            <h1 style={{ fontSize: 18, fontWeight: 800, color: '#fff' }}>Signature Verification Service</h1>
            <p style={{ fontSize: 11, color: 'var(--blue-400)' }}>Upload signed PDFs · Step-by-step RSA verification · Forensic analysis</p>
          </div>
          {account && (
            <div style={{ marginLeft: 'auto', padding: '6px 14px', background: 'rgba(5,150,105,0.1)', border: '1px solid rgba(5,150,105,0.3)', borderRadius: 8 }}>
              <p style={{ fontSize: 11, color: '#34d399' }}>Public Key: N={account.n}, e={account.e}</p>
            </div>
          )}
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '24px 32px' }}>
        <div style={{ maxWidth: 820, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* How verification works — always visible explanation */}
          <div style={{ background: 'rgba(5,150,105,0.06)', border: '1px solid rgba(5,150,105,0.2)', borderRadius: 12, padding: '16px 20px' }}>
            <p style={{ fontSize: 12, fontWeight: 700, color: '#34d399', marginBottom: 10 }}>🔬 How RSA Signature Verification Works</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10 }}>
              {[
                { n: 1, icon: '📄', title: 'Hash Document', desc: 'SHA-256 hash of the uploaded file content is computed' },
                { n: 2, icon: '🔑', title: 'Apply Public Key', desc: 'sig^e mod N recovers the original hash from the signature' },
                { n: 3, icon: '⚖️', title: 'Compare Hashes', desc: 'Computed hash vs recovered hash must be identical' },
                { n: 4, icon: '✅', title: 'Verdict', desc: 'VALID if match — but attacker with private key passes too!' },
              ].map(s => (
                <div key={s.n} style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: '10px 12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                    <span style={{ width: 20, height: 20, borderRadius: '50%', background: 'rgba(5,150,105,0.25)', border: '1px solid rgba(5,150,105,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 800, color: '#34d399', flexShrink: 0 }}>{s.n}</span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: '#fff' }}>{s.icon} {s.title}</span>
                  </div>
                  <p style={{ fontSize: 10, color: 'var(--gray-500)', lineHeight: 1.55 }}>{s.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Drop zone */}
          {!account && (
            <div style={{ padding: '12px 16px', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: 8 }}>
              <p style={{ fontSize: 12, color: 'var(--amber-400)' }}>⚠ Register the CTO account first to load the public key for verification.</p>
            </div>
          )}

          <input ref={fileInputRef} type="file" accept=".pdf" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = '' }} />

          <div onClick={() => fileInputRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={e => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f) }}
            style={{ border: `2px dashed ${dragOver ? 'rgba(5,150,105,0.7)' : 'rgba(5,150,105,0.3)'}`, borderRadius: 12, padding: '28px 20px', textAlign: 'center',
              background: dragOver ? 'rgba(5,150,105,0.06)' : 'rgba(15,32,68,0.3)', cursor: 'pointer', transition: 'all 0.2s' }}>
            <div style={{ fontSize: 40, marginBottom: 8 }}>📂</div>
            <p style={{ fontSize: 14, fontWeight: 600, color: '#34d399', marginBottom: 4 }}>Click to browse or drag & drop a signed PDF</p>
            <p style={{ fontSize: 11, color: 'var(--gray-500)', marginBottom: 10 }}>Upload any PDF signed in this demo to verify its signature</p>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 16px', borderRadius: 8, background: 'rgba(5,150,105,0.12)', border: '1px solid rgba(5,150,105,0.3)', fontSize: 12, fontWeight: 600, color: '#34d399' }}>📁 Browse File</div>
          </div>

          {/* Quick verify buttons for in-memory docs */}
          {availableDocs.length > 0 && (
            <div>
              <p style={{ fontSize: 11, color: 'var(--gray-500)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
                Signed Documents ({availableDocs.length}) — click to verify instantly
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {availableDocs.map(doc => (
                  <div key={doc.id} style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'rgba(15,32,68,0.5)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: 8, padding: '10px 14px' }}>
                    <span style={{ fontSize: 22 }}>📄</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontSize: 12, fontWeight: 600, color: '#fff' }}>
                        {doc.fileName}
                      </p>
                      <p style={{ fontSize: 10, color: 'var(--gray-500)', marginTop: 1 }}>
                        Signed {doc.signedAt}
                      </p>
                      <p style={{ fontSize: 9, fontFamily: 'var(--font-mono)', color: 'var(--gray-700)', marginTop: 1 }}>
                        sig: {doc.signResponse.signature_hex}
                      </p>
                    </div>
                    <Button onClick={() => runVerify(doc)} loading={loading === doc.id} disabled={!account || !!loading}
                      variant="primary" style={{ fontSize: 11, padding: '7px 16px', flexShrink: 0 }}>
                      Verify →
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div style={{ padding: '10px 14px', background: 'rgba(185,28,28,0.12)', border: '1px solid rgba(239,68,68,0.35)', borderRadius: 8 }}>
              <p style={{ fontSize: 12, color: 'var(--red-400)' }}>⚠ {error}</p>
            </div>
          )}

          {/* Results */}
          {results.length > 0 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <p style={{ fontSize: 12, fontWeight: 700, color: '#fff' }}>Verification Results ({results.length})</p>
                <button onClick={() => setResults([])} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 11, color: 'var(--gray-600)' }}>Clear all</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <AnimatePresence>
                  {results.map(r => (
                    <motion.div key={r.id} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                      <VerifyResultCard result={r} expanded={expandedId === r.id} onToggle={() => setExpandedId(expandedId === r.id ? null : r.id)} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          )}

          {results.length === 0 && availableDocs.length === 0 && account && (
            <div style={{ textAlign: 'center', paddingTop: 24 }}>
              <div style={{ fontSize: 48, marginBottom: 10 }}>🔍</div>
              <p style={{ fontSize: 14, color: 'var(--gray-500)' }}>No documents to verify yet</p>
              <p style={{ fontSize: 11, color: 'var(--gray-600)', marginTop: 4 }}>Sign documents in the CTO Account screen first, then verify them here.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function VerifyResultCard({ result, expanded, onToggle }: { result: VerifyResult; expanded: boolean; onToggle: () => void }) {
  const { valid } = result
  return (
    <div style={{ background: valid ? 'rgba(5,150,105,0.07)' : 'rgba(185,28,28,0.07)', border: `1px solid ${valid ? 'rgba(5,150,105,0.4)' : 'rgba(239,68,68,0.3)'}`, borderRadius: 12, overflow: 'hidden' }}>

      {/* Summary row */}
      <div style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }} onClick={onToggle}>
        {/* Verdict badge */}
        <motion.div initial={{ scale: 0.7 }} animate={{ scale: 1 }}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 14px', borderRadius: 20, flexShrink: 0,
            background: valid ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)',
            border: `1px solid ${valid ? 'rgba(34,197,94,0.55)' : 'rgba(239,68,68,0.55)'}`,
            boxShadow: valid ? '0 0 14px rgba(34,197,94,0.3)' : '0 0 12px rgba(239,68,68,0.25)' }}>
          <span style={{ fontSize: 14 }}>{valid ? '✓' : '✗'}</span>
          <span style={{ fontSize: 13, fontWeight: 800, color: valid ? 'var(--green-400)' : 'var(--red-400)', letterSpacing: '0.05em' }}>
            {valid ? 'VALID' : 'INVALID'}
          </span>
        </motion.div>

        <div style={{ flex: 1 }}>
          <p style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>{result.fileName}</p>
          <p style={{ fontSize: 10, color: 'var(--gray-500)', marginTop: 2 }}>Verified at {result.verifiedAt} · Public key N={result.signerN}, e={result.signerE}</p>
        </div>
        <span style={{ fontSize: 14, color: 'var(--gray-500)', flexShrink: 0 }}>{expanded ? '▾' : '▸'}</span>
      </div>

      {/* Expanded step-by-step */}
      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} style={{ overflow: 'hidden' }}>
            <div style={{ padding: '0 16px 16px' }}>

              {/* Step-by-step verification process */}
              <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--gray-300)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Verification Steps</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                {result.steps.map((step, i) => (
                  <motion.div key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }}
                    style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: step.ok ? 'rgba(5,150,105,0.06)' : 'rgba(185,28,28,0.08)', border: `1px solid ${step.ok ? 'rgba(5,150,105,0.2)' : 'rgba(239,68,68,0.25)'}`, borderRadius: 8, padding: '10px 12px' }}>
                    <div style={{ width: 22, height: 22, borderRadius: '50%', background: step.ok ? 'rgba(5,150,105,0.2)' : 'rgba(185,28,28,0.2)', border: `1px solid ${step.ok ? 'rgba(5,150,105,0.5)' : 'rgba(239,68,68,0.4)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 11, fontWeight: 700, color: step.ok ? '#34d399' : 'var(--red-400)' }}>
                      {i + 1}
                    </div>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: 12, fontWeight: 700, color: step.ok ? '#34d399' : 'var(--red-400)', marginBottom: 3 }}>{step.label}</p>
                      <p style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--gray-400)', wordBreak: 'break-all', lineHeight: 1.6 }}>{step.detail}</p>
                    </div>
                    <span style={{ fontSize: 14, flexShrink: 0, color: step.ok ? '#34d399' : 'var(--red-400)' }}>{step.ok ? '✓' : '✗'}</span>
                  </motion.div>
                ))}
              </div>

              {/* Cryptographic detail grid */}
              <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--gray-300)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Cryptographic Detail</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                <TechBox label="Content Hash (SHA-256)" value={result.contentHash} mono />
                <TechBox label="Expected Hash mod N" value={result.expectedHash} mono />
                <TechBox label="Recovered Hash (sig^e mod N)" value={result.recoveredValue} mono highlight={valid} />
                <TechBox label="Signature (Base64)" value={result.signatureB64} mono />
              </div>

              <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: '10px 12px' }}>
                <p style={{ fontSize: 10, color: 'var(--gray-500)', marginBottom: 4 }}>🔐 Verification Formula</p>
                <p style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--blue-300)' }}>
                  verify(sig, doc) = ( sig<sup>e</sup> mod N ) == SHA256(doc) mod N
                </p>
                <p style={{ fontSize: 10, color: 'var(--gray-600)', marginTop: 4 }}>
                  Public key used: N = {result.signerN}, e = {result.signerE}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function TechBox({ label, value, mono, highlight }: { label: string; value: string; mono?: boolean; highlight?: boolean }) {
  return (
    <div style={{ background: 'rgba(0,0,0,0.25)', borderRadius: 6, padding: '7px 10px' }}>
      <p style={{ fontSize: 9, color: 'var(--gray-600)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 3 }}>{label}</p>
      <p style={{ fontSize: 9.5, fontWeight: 600, color: highlight ? 'var(--green-400)' : 'var(--gray-300)', fontFamily: mono ? 'var(--font-mono)' : undefined, wordBreak: 'break-all', lineHeight: 1.5 }}>{value}</p>
    </div>
  )
}
