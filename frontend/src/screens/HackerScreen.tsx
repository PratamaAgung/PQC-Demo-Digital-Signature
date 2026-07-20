import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { factorKey, signDoc, FactorResponse, RegisterResponse } from '../api'
import { hashBytes, appendSignaturePage, SignedPdfMeta, toBlob } from '../utils/pdfUtils'
import Button from '../components/Button'
import { SignedDoc } from './AccountScreen'

interface Props {
  account: RegisterResponse | null
  signedDocs: SignedDoc[]
  onForged: (doc: SignedDoc) => void
}

const SHOR_PHASES = [
  { icon: '📡', label: 'Intercepting public certificate from CA server...', sub: 'Public keys are openly broadcast — no breach needed', ms: 700 },
  { icon: '🔎', label: 'Extracting RSA modulus N from certificate...', sub: 'N = p × q where p, q are large secret primes', ms: 600 },
  { icon: '⚛️', label: "Initializing Shor's Algorithm quantum circuit...", sub: 'Quantum superposition on O(log N) qubits', ms: 900 },
  { icon: '🌊', label: 'Quantum Fourier Transform — finding period r...', sub: 'QFT finds r such that a^r ≡ 1 (mod N)', ms: 1100 },
  { icon: '🧮', label: 'Computing GCD to extract prime factors...', sub: 'gcd(a^(r/2) ± 1, N) → reveals p and q', ms: 700 },
  { icon: '💡', label: 'Prime factors p and q found!', sub: 'N fully decomposed: N = p × q ✓', ms: 500 },
  { icon: '🔢', label: 'Computing Euler totient φ(N) = (p−1)(q−1)...', sub: 'φ(N) is the order of the multiplicative group', ms: 400 },
  { icon: '🗝️', label: 'Deriving private key: d = e⁻¹ mod φ(N)...', sub: 'Modular inverse via Extended Euclidean Algorithm', ms: 400 },
  { icon: '💀', label: 'PRIVATE KEY RECOVERED — RSA BROKEN', sub: 'Attacker now possesses the signing key', ms: 0 },
]

export default function HackerScreen({ account, signedDocs, onForged }: Props) {
  const [loadingAttack, setLoadingAttack] = useState(false)
  const [factorData, setFactorData] = useState<FactorResponse | null>(null)
  const [phase, setPhase] = useState(-1)
  const [barPct, setBarPct] = useState(0)
  const [attackError, setAttackError] = useState<string | null>(null)

  // Intercepted doc (user picks a signed doc to "intercept")
  const [interceptedDoc, setInterceptedDoc] = useState<SignedDoc | null>(null)
  const interceptFileRef = useRef<HTMLInputElement>(null)

  // Upload & forge state
  const [uploadedFile, setUploadedFile] = useState<{ name: string; bytes: Uint8Array; size: number } | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [loadingForge, setLoadingForge] = useState(false)
  const [forgedDoc, setForgedDoc] = useState<SignedDoc | null>(null)
  const [forgeError, setForgeError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!loadingAttack) {
      if (factorData) { setPhase(SHOR_PHASES.length - 1); setBarPct(100) }
      return
    }
    setPhase(0); setBarPct(0)
    let idx = 0
    const advance = () => {
      if (idx >= SHOR_PHASES.length - 1) return
      idx++
      setPhase(idx)
      setBarPct(Math.round((idx / (SHOR_PHASES.length - 1)) * 100))
      if (SHOR_PHASES[idx].ms > 0) setTimeout(advance, SHOR_PHASES[idx].ms)
    }
    const t = setTimeout(advance, SHOR_PHASES[0].ms)
    return () => clearTimeout(t)
  }, [loadingAttack, factorData])

  const handleAttack = async () => {
    if (!account || !interceptedDoc) return
    setLoadingAttack(true); setAttackError(null); setFactorData(null)
    try {
      const data = await factorKey()
      setFactorData(data)
    } catch (e) { setAttackError(e instanceof Error ? e.message : String(e)) }
    finally { setLoadingAttack(false) }
  }

  // Intercept: user uploads/picks a signed doc to extract public key & signature
  const handleInterceptFile = (file: File) => {
    // Match against in-memory signed docs by filename
    const match = signedDocs.find(d => file.name.toLowerCase().includes(d.fileName.toLowerCase().replace(/\.[^.]+$/, '')))
      ?? signedDocs[signedDocs.length - 1]
    if (match) setInterceptedDoc(match)
    else setAttackError('Upload a signed document from the CTO Account panel.')
  }

  const handleFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = e => {
      const arrayBuf = e.target?.result as ArrayBuffer
      setUploadedFile({ name: file.name, bytes: new Uint8Array(arrayBuf), size: file.size })
      setForgedDoc(null)
    }
    reader.readAsArrayBuffer(file)
  }

  const handleForge = async () => {
    if (!uploadedFile || !account || !factorData) return
    setLoadingForge(true); setForgeError(null)
    try {
      const hash = await hashBytes(uploadedFile.bytes)
      const resp = await signDoc(hash, account.full_name, true)
      const now = new Date().toLocaleString('id-ID')
      const meta: SignedPdfMeta = {
        contentHash: hash,
        signatureB64: resp.signature_b64,
        signatureHex: resp.signature_hex,
        signer: account.full_name,
        keyType: 'recovered',
        n: resp.n, e: resp.e,
        keyBits: account.key_size_bits,
        signedAt: now,
      }
      const pdfBlob = await appendSignaturePage(uploadedFile.bytes, meta)
      const pdfUrl = URL.createObjectURL(pdfBlob)
      const doc: SignedDoc = {
        id: `forged-${Date.now()}`,
        fileName: uploadedFile.name,
        originalBytes: uploadedFile.bytes,
        contentHash: hash,
        signResponse: resp,
        pdfBlob, pdfUrl,
        isForged: true,
        signedAt: now,
      }
      setForgedDoc(doc)
      onForged(doc)
    } catch (e) { setForgeError(e instanceof Error ? e.message : String(e)) }
    finally { setLoadingForge(false) }
  }

  const handleDownload = (doc: SignedDoc) => {
    const a = document.createElement('a')
    a.href = doc.pdfUrl
    a.download = `FORGED_${doc.fileName.replace(/\.[^.]+$/, '')}.pdf`
    a.click()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Header */}
      <div style={{ background: 'rgba(30,0,0,0.9)', borderBottom: '1px solid rgba(239,68,68,0.25)', padding: '20px 32px', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 42, height: 42, borderRadius: 10, background: 'linear-gradient(135deg,#7f1d1d,#dc2626)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, boxShadow: '0 0 16px rgba(239,68,68,0.4)' }}>💀</div>
          <div>
            <h1 style={{ fontSize: 18, fontWeight: 800, color: 'var(--red-400)' }}>Hacker Console</h1>
            <p style={{ fontSize: 11, color: 'rgba(248,113,113,0.7)' }}>Shor's Algorithm · Quantum Key Recovery · Signature Forgery</p>
          </div>
          {!account && (
            <div style={{ marginLeft: 'auto', padding: '6px 14px', background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 8, fontSize: 11, color: 'var(--amber-400)' }}>
              ⚠ Register CTO account first
            </div>
          )}
          {account && (
            <div style={{ marginLeft: 'auto', padding: '6px 14px', background: 'rgba(185,28,28,0.2)', border: '1px solid rgba(239,68,68,0.35)', borderRadius: 8 }}>
              <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--red-400)' }}>Target: {account.full_name}</p>
              <p style={{ fontSize: 10, color: 'var(--gray-500)' }}>N={account.n} · e={account.e} · {account.key_size_bits}-bit</p>
            </div>
          )}
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '24px 32px' }}>
        <div style={{ maxWidth: 820, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 24 }}>

          {/* ── SECTION 0: INTERCEPT SIGNED DOC ── */}
          <Section label="PHASE 0" title="Intercept Signed Document (Get Public Key)" color="red">
            <p style={{ fontSize: 12, color: 'var(--gray-400)', lineHeight: 1.65, marginBottom: 14 }}>
              The attacker intercepts a signed document to extract the <strong style={{ color: 'var(--amber-400)' }}>public key (N, e)</strong> and
              the digital signature. The public key is embedded in the signed PDF — no breach needed, it's public information.
            </p>

            {/* Upload or pick */}
            <input ref={interceptFileRef} type="file" accept=".pdf,.txt" style={{ display: 'none' }}
              onChange={e => { const f = e.target.files?.[0]; if (f) handleInterceptFile(f); e.target.value = '' }} />

            {signedDocs.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                <p style={{ fontSize: 10, color: 'var(--gray-500)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Available signed documents to intercept:</p>
                {signedDocs.filter(d => !d.isForged).map(doc => (
                  <div key={doc.id} onClick={() => setInterceptedDoc(doc)} style={{
                    display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
                    background: interceptedDoc?.id === doc.id ? 'rgba(239,68,68,0.1)' : 'rgba(0,0,0,0.2)',
                    border: `1px solid ${interceptedDoc?.id === doc.id ? 'rgba(239,68,68,0.5)' : 'rgba(75,85,99,0.3)'}`,
                    borderRadius: 8, cursor: 'pointer', transition: 'all 0.15s',
                  }}>
                    <span style={{ fontSize: 18 }}>📄</span>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: 12, fontWeight: 600, color: interceptedDoc?.id === doc.id ? 'var(--red-400)' : '#fff' }}>{doc.fileName}</p>
                      <p style={{ fontSize: 10, color: 'var(--gray-500)' }}>Signed {doc.signedAt} · sig: {doc.signResponse.signature_hex}</p>
                    </div>
                    {interceptedDoc?.id === doc.id && <span style={{ fontSize: 11, color: 'var(--red-400)', fontWeight: 700 }}>✓ Selected</span>}
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ border: '2px dashed rgba(239,68,68,0.25)', borderRadius: 10, padding: '24px', textAlign: 'center', marginBottom: 12, cursor: 'pointer' }}
                onClick={() => interceptFileRef.current?.click()}>
                <div style={{ fontSize: 36, marginBottom: 6 }}>📂</div>
                <p style={{ fontSize: 13, color: 'rgba(248,113,113,0.7)' }}>Upload a signed document (PDF)</p>
                <p style={{ fontSize: 10, color: 'var(--gray-600)' }}>Or sign a document in the CTO Account panel first</p>
              </div>
            )}

            {/* Extracted info */}
            <AnimatePresence>
              {interceptedDoc && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  style={{ background: 'rgba(185,28,28,0.08)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '12px 14px' }}>
                  <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--red-400)', marginBottom: 8 }}>📡 Extracted from intercepted document:</p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, marginBottom: 8 }}>
                    <KV label="Public Key N" value={String(interceptedDoc.signResponse.n)} mono />
                    <KV label="Public Key e" value={String(interceptedDoc.signResponse.e)} mono />
                  </div>
                  <div style={{ marginBottom: 4 }}>
                    <p style={{ fontSize: 9, color: 'var(--gray-600)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 2 }}>Signature (intercepted)</p>
                    <p style={{ fontSize: 9.5, fontFamily: 'var(--font-mono)', color: 'var(--gray-400)', wordBreak: 'break-all' }}>{interceptedDoc.signResponse.signature_hex}</p>
                  </div>
                  <p style={{ fontSize: 10, color: 'var(--gray-500)', marginTop: 6 }}>
                    ✓ Public key extracted. Ready to factor N and recover private key d.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </Section>

          {/* ── SECTION 1: ATTACK ── */}
          <Section label="PHASE 1" title="Quantum Key Recovery via Shor's Algorithm" color="red">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
              {/* Classical comparison */}
              <div style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(75,85,99,0.3)', borderRadius: 10, padding: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <span style={{ fontSize: 18 }}>🖥️</span>
                  <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--gray-300)' }}>Classical Brute Force</p>
                </div>
                <p style={{ fontSize: 11, color: 'var(--gray-500)', lineHeight: 1.65, marginBottom: 10 }}>
                  Trial division of a 2048-bit RSA modulus on modern hardware would require testing ~2<sup>1024</sup> candidates.
                </p>
                {factorData ? (
                  <div style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: 6, padding: '8px 10px' }}>
                    <p style={{ fontSize: 10, color: 'var(--amber-400)', fontWeight: 700, marginBottom: 2 }}>Estimated for 2048-bit key:</p>
                    <p style={{ fontSize: 13, fontWeight: 800, color: 'var(--amber-400)', fontFamily: 'var(--font-mono)', lineHeight: 1.4 }}>{factorData.classical_estimate_label}</p>
                  </div>
                ) : (
                  <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 6, padding: '8px 10px' }}>
                    <p style={{ fontSize: 11, color: 'var(--gray-600)' }}>Run attack to see estimate →</p>
                  </div>
                )}
              </div>
              {/* Quantum comparison */}
              <div style={{ background: 'rgba(185,28,28,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 10, padding: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <span style={{ fontSize: 18 }}>⚛️</span>
                  <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--red-400)' }}>Quantum (Shor's Algorithm)</p>
                </div>
                <p style={{ fontSize: 11, color: 'var(--gray-500)', lineHeight: 1.65, marginBottom: 10 }}>
                  Shor's Algorithm runs in polynomial time O((log N)³) — exponentially faster than any known classical approach.
                </p>
                {factorData ? (
                  <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.35)', borderRadius: 6, padding: '8px 10px' }}>
                    <p style={{ fontSize: 10, color: 'var(--red-400)', fontWeight: 700, marginBottom: 2 }}>Demo key factored in:</p>
                    <p style={{ fontSize: 13, fontWeight: 800, color: 'var(--red-400)', fontFamily: 'var(--font-mono)' }}>{factorData.quantum_ms.toFixed(3)} ms</p>
                    <p style={{ fontSize: 9, color: 'var(--gray-500)', marginTop: 2 }}>(trial division on {account?.key_size_bits}-bit demo key)</p>
                  </div>
                ) : (
                  <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 6, padding: '8px 10px' }}>
                    <p style={{ fontSize: 11, color: 'var(--gray-600)' }}>Run attack to see result →</p>
                  </div>
                )}
              </div>
            </div>

            {/* Progress bar */}
            <AnimatePresence>
              {(loadingAttack || factorData) && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                    <span style={{ fontSize: 11, color: 'var(--gray-400)' }}>Attack Progress</span>
                    <span style={{ fontSize: 11, fontWeight: 700, fontFamily: 'var(--font-mono)', color: barPct === 100 ? 'var(--red-400)' : 'var(--amber-400)' }}>{barPct}%</span>
                  </div>
                  <div style={{ height: 7, background: 'rgba(0,0,0,0.5)', borderRadius: 4, overflow: 'hidden' }}>
                    <motion.div animate={{ width: `${barPct}%` }} transition={{ duration: 0.4, ease: 'easeOut' }}
                      style={{ height: '100%', background: barPct === 100 ? 'linear-gradient(90deg,#991b1b,#ef4444)' : 'linear-gradient(90deg,#b45309,#fbbf24)', borderRadius: 4,
                        boxShadow: barPct === 100 ? '0 0 10px rgba(239,68,68,0.7)' : '0 0 8px rgba(251,191,36,0.5)' }} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Phase log */}
            <AnimatePresence>
              {(loadingAttack || factorData) && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ marginBottom: 12 }}>
                  <div style={{ background: 'rgba(0,0,0,0.3)', borderRadius: 8, padding: '10px', border: '1px solid rgba(239,68,68,0.15)' }}>
                    {SHOR_PHASES.map((p, i) => (
                      <motion.div key={i} animate={{ opacity: phase >= i ? 1 : 0.18 }} transition={{ duration: 0.25 }}
                        style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '4px 6px', borderRadius: 5, marginBottom: 1,
                          background: phase === i && loadingAttack ? 'rgba(245,158,11,0.07)' : 'transparent' }}>
                        <span style={{ fontSize: 12, flexShrink: 0, marginTop: 1 }}>{p.icon}</span>
                        <div style={{ flex: 1 }}>
                          <p style={{ fontSize: 11, fontWeight: phase >= i ? 600 : 400, color: i === SHOR_PHASES.length - 1 && phase >= i ? 'var(--red-400)' : phase >= i ? 'var(--gray-200)' : 'var(--gray-700)' }}>{p.label}</p>
                          {phase >= i && <p style={{ fontSize: 9.5, color: 'var(--gray-600)', marginTop: 1 }}>{p.sub}</p>}
                        </div>
                        <div style={{ flexShrink: 0, marginTop: 2 }}>
                          {phase > i && <span style={{ fontSize: 10, color: 'var(--green-400)' }}>✓</span>}
                          {phase === i && loadingAttack && <Spinner />}
                          {phase === i && !loadingAttack && i === SHOR_PHASES.length - 1 && <span style={{ fontSize: 10, color: 'var(--red-400)' }}>✓</span>}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Result */}
            <AnimatePresence>
              {factorData && (
                <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} style={{ background: 'rgba(185,28,28,0.12)', border: '1px solid rgba(239,68,68,0.5)', borderRadius: 10, padding: '14px', marginBottom: 14, boxShadow: '0 0 24px rgba(239,68,68,0.15)' }}>
                  <p style={{ fontSize: 13, fontWeight: 800, color: 'var(--red-400)', marginBottom: 10 }}>🔓 Private Key Recovered</p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginBottom: 10 }}>
                    <KV label="Prime p" value={String(factorData.p)} mono />
                    <KV label="Prime q" value={String(factorData.q)} mono />
                    <KV label="Private d ⚠" value={String(factorData.d)} mono highlight />
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9.5, color: 'var(--gray-600)', background: 'rgba(0,0,0,0.25)', borderRadius: 6, padding: '8px 10px', maxHeight: 100, overflowY: 'auto' }}>
                    {factorData.steps.map((s, i) => <p key={i} style={{ lineHeight: 1.75 }}>{'>'} {s}</p>)}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {attackError && <p style={{ fontSize: 11, color: 'var(--red-400)', marginBottom: 10 }}>⚠ {attackError}</p>}
            <Button onClick={handleAttack} loading={loadingAttack} disabled={!account || !interceptedDoc} variant="danger" fullWidth>
              {factorData ? '↺ Re-run Shor Attack' : '⚛️ Launch Shor\'s Algorithm Attack'}
            </Button>
          </Section>

          {/* ── SECTION 2: FORGE ── */}
          <Section label="PHASE 2" title="Upload & Sign Any Document with Recovered Key" color="red">
            {!factorData ? (
              <div style={{ padding: '20px', textAlign: 'center', background: 'rgba(0,0,0,0.2)', borderRadius: 8, border: '1px dashed rgba(239,68,68,0.2)' }}>
                <p style={{ fontSize: 13, color: 'var(--gray-600)' }}>Complete Phase 1 first to recover the private key</p>
              </div>
            ) : (
              <>
                <div style={{ background: 'rgba(185,28,28,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, padding: '10px 14px', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 16 }}>🔓</span>
                  <p style={{ fontSize: 11, color: 'var(--red-400)' }}>
                    Private key <strong>d = {factorData.d}</strong> recovered — attacker can now impersonate <strong>{account?.full_name}</strong> on any document.
                  </p>
                </div>

                {/* File input */}
                <input ref={fileInputRef} type="file" accept=".pdf" style={{ display: 'none' }}
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = '' }} />
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={e => { e.preventDefault(); setDragOver(true) }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={e => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f) }}
                  style={{ border: `2px dashed ${dragOver ? 'rgba(239,68,68,0.7)' : uploadedFile ? 'rgba(239,68,68,0.45)' : 'rgba(239,68,68,0.25)'}`,
                    borderRadius: 10, padding: '22px 20px', textAlign: 'center',
                    background: dragOver ? 'rgba(185,28,28,0.1)' : uploadedFile ? 'rgba(185,28,28,0.06)' : 'transparent',
                    cursor: 'pointer', transition: 'all 0.2s', marginBottom: 12 }}>
                  <div style={{ fontSize: 32, marginBottom: 6 }}>{uploadedFile ? '📄' : '📂'}</div>
                  {uploadedFile ? (
                    <>
                      <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--red-400)', marginBottom: 2 }}>{uploadedFile.name}</p>
                      <p style={{ fontSize: 10, color: 'var(--gray-500)' }}>{(uploadedFile.size / 1024).toFixed(1)} KB · Click to replace</p>
                    </>
                  ) : (
                    <>
                      <p style={{ fontSize: 13, fontWeight: 600, color: 'rgba(248,113,113,0.8)', marginBottom: 3 }}>Upload any PDF to forge-sign</p>
                      <p style={{ fontSize: 10, color: 'var(--gray-600)' }}>Supports .pdf</p>
                    </>
                  )}
                </div>

                {/* Preview */}
                {uploadedFile && (
                  <div style={{ background: '#fff', borderRadius: 8, overflow: 'hidden', marginBottom: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.4)' }}>
                    <div style={{ background: '#fef2f2', borderBottom: '1px solid #fecaca', padding: '7px 14px', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 13 }}>⚠️</span>
                      <span style={{ fontSize: 11, fontWeight: 600, color: '#991b1b' }}>{uploadedFile.name} — will be signed as {account?.full_name}</span>
                      <span style={{ marginLeft: 'auto', fontSize: 10, color: '#94a3b8' }}>{(uploadedFile.size / 1024).toFixed(1)} KB</span>
                    </div>
                    <iframe
                      src={URL.createObjectURL(toBlob(uploadedFile.bytes, 'application/pdf'))}
                      style={{ width: '100%', height: 200, border: 'none' }}
                      title="PDF Preview"
                    />
                  </div>
                )}

                {forgeError && <p style={{ fontSize: 11, color: 'var(--red-400)', marginBottom: 10 }}>⚠ {forgeError}</p>}

                <Button onClick={handleForge} loading={loadingForge} disabled={!uploadedFile} variant="danger" fullWidth>
                  🦹 Sign with Recovered Private Key
                </Button>

                {/* Forged result */}
                <AnimatePresence>
                  {forgedDoc && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                      style={{ marginTop: 14, background: 'rgba(185,28,28,0.1)', border: '1px solid rgba(239,68,68,0.45)', borderRadius: 10, padding: '14px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 18 }}>🦹</span>
                          <div>
                            <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--red-400)' }}>Document Forged Successfully</p>
                            <p style={{ fontSize: 10, color: 'var(--gray-500)' }}>Signed at {forgedDoc.signedAt} using recovered key</p>
                          </div>
                        </div>
                        <Button onClick={() => handleDownload(forgedDoc)} variant="ghost" style={{ fontSize: 11, padding: '5px 12px' }}>⬇ Download</Button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                        <KV label="File" value={forgedDoc.fileName} />
                        <KV label="Key used" value="RECOVERED (d stolen)" highlight />
                      </div>
                      <p style={{ fontSize: 9, color: 'var(--gray-500)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 3 }}>Signature (Hex)</p>
                      <div style={{ background: 'rgba(0,0,0,0.3)', borderRadius: 5, padding: '7px 9px', fontFamily: 'var(--font-mono)', fontSize: 9.5, color: 'var(--red-400)', wordBreak: 'break-all', lineHeight: 1.5 }}>
                        {forgedDoc.signResponse.signature_hex}
                      </div>
                      <p style={{ fontSize: 9, color: 'var(--gray-500)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 3, marginTop: 8 }}>Content Hash (SHA-256)</p>
                      <div style={{ background: 'rgba(0,0,0,0.3)', borderRadius: 5, padding: '7px 9px', fontFamily: 'var(--font-mono)', fontSize: 9.5, color: 'var(--gray-400)', wordBreak: 'break-all' }}>
                        {forgedDoc.contentHash}
                      </div>
                      {/* PDF preview */}
                      <div style={{ marginTop: 12, background: '#fff', borderRadius: 8, overflow: 'hidden' }}>
                        <div style={{ background: '#fef2f2', borderBottom: '1px solid #fecaca', padding: '6px 12px' }}>
                          <span style={{ fontSize: 11, fontWeight: 600, color: '#991b1b' }}>📄 Forged PDF Preview</span>
                        </div>
                        <iframe src={forgedDoc.pdfUrl} style={{ width: '100%', height: 300, border: 'none' }} title="Forged PDF" />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}
          </Section>

        </div>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}

function Section({ label, title, color, children }: { label: string; title: string; color: string; children: React.ReactNode }) {
  return (
    <div style={{ background: 'rgba(15,32,68,0.5)', border: `1px solid ${color === 'red' ? 'rgba(239,68,68,0.2)' : 'rgba(59,130,246,0.2)'}`, borderRadius: 12, overflow: 'hidden' }}>
      <div style={{ padding: '12px 18px', borderBottom: `1px solid ${color === 'red' ? 'rgba(239,68,68,0.15)' : 'rgba(59,130,246,0.15)'}`, background: color === 'red' ? 'rgba(127,29,29,0.2)' : 'rgba(30,58,138,0.2)', display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 4, background: color === 'red' ? 'rgba(185,28,28,0.3)' : 'rgba(37,99,235,0.3)', border: `1px solid ${color === 'red' ? 'rgba(239,68,68,0.4)' : 'rgba(59,130,246,0.4)'}`, color: color === 'red' ? 'var(--red-400)' : 'var(--blue-400)', letterSpacing: '0.06em' }}>{label}</span>
        <span style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>{title}</span>
      </div>
      <div style={{ padding: '18px' }}>{children}</div>
    </div>
  )
}

function KV({ label, value, mono, highlight }: { label: string; value: string; mono?: boolean; highlight?: boolean }) {
  return (
    <div style={{ background: 'rgba(0,0,0,0.25)', borderRadius: 6, padding: '6px 9px' }}>
      <p style={{ fontSize: 9, color: 'var(--gray-600)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 2 }}>{label}</p>
      <p style={{ fontSize: 11, fontWeight: 600, color: highlight ? 'var(--red-400)' : 'var(--gray-200)', fontFamily: mono ? 'var(--font-mono)' : undefined, wordBreak: 'break-all' }}>{value}</p>
    </div>
  )
}

function Spinner() {
  return <span style={{ width: 10, height: 10, border: '2px solid rgba(245,158,11,0.3)', borderTopColor: 'var(--amber-400)', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} />
}
