import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { registerAccount, signDoc, RegisterResponse, SignResponse } from '../api'
import { hashBytes, appendSignaturePage, SignedPdfMeta, toBlob } from '../utils/pdfUtils'
import Button from '../components/Button'

interface Props {
  account: RegisterResponse | null
  onRegistered: (acc: RegisterResponse) => void
  onSigned: (doc: SignedDoc) => void
}

export interface SignedDoc {
  id: string
  fileName: string
  originalBytes: Uint8Array
  contentHash: string
  signResponse: SignResponse
  pdfBlob: Blob
  pdfUrl: string
  isForged: boolean
  signedAt: string
}

type ScreenStep = 'register' | 'upload' | 'sign' | 'done'

export default function AccountScreen({ account, onRegistered, onSigned }: Props) {
  const [step, setStep] = useState<ScreenStep>(account ? 'upload' : 'register')
  const [form, setForm] = useState({ full_name: 'Dony Oskaria', organization: 'Danantara Indonesia', title: 'Chief Technology Officer', email: 'dony.oskaria@danantara.id' })
  const [loadingReg, setLoadingReg] = useState(false)
  const [loadingSign, setLoadingSign] = useState(false)
  const [uploadedFile, setUploadedFile] = useState<{ name: string; bytes: Uint8Array; size: number } | null>(null)
  const [signedDoc, setSignedDoc] = useState<SignedDoc | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleRegister = async () => {
    setLoadingReg(true); setError(null)
    try {
      const acc = await registerAccount(form)
      onRegistered(acc)
      setStep('upload')
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) }
    finally { setLoadingReg(false) }
  }

  const handleFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = e => {
      const arrayBuf = e.target?.result as ArrayBuffer
      setUploadedFile({ name: file.name, bytes: new Uint8Array(arrayBuf), size: file.size })
      setSignedDoc(null)
      setStep('sign')
    }
    reader.readAsArrayBuffer(file)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  const handleSign = async () => {
    if (!uploadedFile || !account) return
    setLoadingSign(true); setError(null)
    try {
      const hash = await hashBytes(uploadedFile.bytes)
      const resp = await signDoc(hash, account.full_name, false)
      const now = new Date().toLocaleString('id-ID')
      const meta: SignedPdfMeta = {
        contentHash: hash,
        signatureB64: resp.signature_b64,
        signatureHex: resp.signature_hex,
        signer: account.full_name,
        keyType: 'legitimate',
        n: resp.n, e: resp.e,
        keyBits: account.key_size_bits,
        signedAt: now,
      }
      const pdfBlob = await appendSignaturePage(uploadedFile.bytes, meta)
      const pdfUrl = URL.createObjectURL(pdfBlob)
      const doc: SignedDoc = {
        id: `real-${Date.now()}`,
        fileName: uploadedFile.name,
        originalBytes: uploadedFile.bytes,
        contentHash: hash,
        signResponse: resp,
        pdfBlob, pdfUrl,
        isForged: false,
        signedAt: now,
      }
      setSignedDoc(doc)
      onSigned(doc)
      setStep('done')
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) }
    finally { setLoadingSign(false) }
  }

  const handleDownload = () => {
    if (!signedDoc) return
    const a = document.createElement('a')
    a.href = signedDoc.pdfUrl
    a.download = `signed_${signedDoc.fileName.replace(/\.[^.]+$/, '')}.pdf`
    a.click()
  }

  const STEPS = ['register', 'upload', 'sign', 'done']
  const stepIdx = STEPS.indexOf(step)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Screen header */}
      <div style={{ background: 'rgba(15,32,68,0.95)', borderBottom: '1px solid rgba(59,130,246,0.2)', padding: '20px 32px', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
          <div style={{ width: 42, height: 42, borderRadius: 10, background: 'linear-gradient(135deg,#1d4ed8,#3b82f6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, boxShadow: '0 0 16px rgba(59,130,246,0.4)' }}>
            🏛️
          </div>
          <div>
            <h1 style={{ fontSize: 18, fontWeight: 800, color: '#fff' }}>Danantara e-Sign</h1>
            <p style={{ fontSize: 11, color: 'var(--blue-400)' }}>CTO Account · Digital Document Signing Platform</p>
          </div>
          {account && (
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg,#1d4ed8,#06b6d4)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 800, color: '#fff' }}>
                {account.full_name.charAt(0)}
              </div>
              <div>
                <p style={{ fontSize: 12, fontWeight: 700, color: '#fff' }}>{account.full_name}</p>
                <p style={{ fontSize: 10, color: 'var(--green-400)' }}>● Registered · RSA {account.key_size_bits}-bit Key</p>
              </div>
            </div>
          )}
        </div>
        {/* Step progress */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
          {[
            { key: 'register', label: 'Register Account' },
            { key: 'upload',   label: 'Upload Document' },
            { key: 'sign',     label: 'Sign Document' },
            { key: 'done',     label: 'Complete' },
          ].map((s, i) => {
            const done = STEPS.indexOf(s.key) < stepIdx
            const active = s.key === step
            return (
              <div key={s.key} style={{ display: 'flex', alignItems: 'center', flex: i < 3 ? 1 : undefined }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{
                    width: 24, height: 24, borderRadius: '50%', flexShrink: 0,
                    background: done ? 'var(--green-500)' : active ? 'var(--blue-600)' : 'rgba(55,65,81,0.5)',
                    border: `2px solid ${done ? 'var(--green-400)' : active ? 'var(--blue-400)' : 'rgba(75,85,99,0.5)'}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 10, fontWeight: 800, color: '#fff',
                    boxShadow: active ? '0 0 10px rgba(59,130,246,0.6)' : 'none',
                  }}>{done ? '✓' : i + 1}</div>
                  <span style={{ fontSize: 11, fontWeight: active ? 700 : 400, color: active ? 'var(--blue-300)' : done ? 'var(--green-400)' : 'var(--gray-600)' }}>
                    {s.label}
                  </span>
                </div>
                {i < 3 && <div style={{ flex: 1, height: 1, background: done ? 'rgba(34,197,94,0.4)' : 'rgba(75,85,99,0.3)', margin: '0 8px' }} />}
              </div>
            )
          })}
        </div>
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '28px 32px' }}>
        <AnimatePresence mode="wait">

          {/* ── REGISTER ── */}
          {step === 'register' && (
            <motion.div key="register" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div style={{ maxWidth: 560, margin: '0 auto' }}>
                <h2 style={{ fontSize: 20, fontWeight: 800, color: '#fff', marginBottom: 6 }}>Create Your Signing Account</h2>
                <p style={{ fontSize: 13, color: 'var(--gray-400)', marginBottom: 24, lineHeight: 1.6 }}>
                  Registering generates an RSA key pair. Your private key is stored securely and used to sign documents.
                  <span style={{ display: 'block', marginTop: 4, color: 'var(--amber-400)', fontSize: 11 }}>
                    ⚠ Demo uses a 32-bit key for educational purposes.
                  </span>
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
                  <FormField label="Full Name" value={form.full_name} onChange={v => setForm(f => ({ ...f, full_name: v }))} />
                  <FormField label="Title / Role" value={form.title} onChange={v => setForm(f => ({ ...f, title: v }))} />
                  <FormField label="Organization" value={form.organization} onChange={v => setForm(f => ({ ...f, organization: v }))} />
                  <FormField label="Email" value={form.email} onChange={v => setForm(f => ({ ...f, email: v }))} />
                </div>

                <div style={{ background: 'rgba(37,99,235,0.08)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: 10, padding: '14px 16px', marginBottom: 20 }}>
                  <p style={{ fontSize: 11, color: 'var(--blue-300)', fontWeight: 600, marginBottom: 4 }}>🔑 What will be generated:</p>
                  <p style={{ fontSize: 11, color: 'var(--gray-400)', lineHeight: 1.7 }}>
                    • RSA key pair (32-bit demo modulus)<br />
                    • Public key bound to your identity<br />
                    • Private key used exclusively for signing<br />
                    • Certificate with your name, org, and public key
                  </p>
                </div>

                {error && <ErrorBox msg={error} />}
                <Button onClick={handleRegister} loading={loadingReg} fullWidth>
                  Create Account & Generate RSA Key Pair →
                </Button>
              </div>
            </motion.div>
          )}

          {/* ── UPLOAD ── */}
          {(step === 'upload' || step === 'sign') && account && (
            <motion.div key="upload" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div style={{ maxWidth: 720, margin: '0 auto' }}>
                <h2 style={{ fontSize: 18, fontWeight: 800, color: '#fff', marginBottom: 4 }}>Upload Document to Sign</h2>
                <p style={{ fontSize: 12, color: 'var(--gray-400)', marginBottom: 22 }}>Upload a .txt or .pdf file, review the content, then apply your digital signature.</p>

                {/* Certificate badge */}
                <div style={{ background: 'rgba(34,197,94,0.06)', border: '1px solid rgba(34,197,94,0.25)', borderRadius: 10, padding: '12px 16px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 14 }}>
                  <span style={{ fontSize: 24 }}>🔒</span>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--green-400)' }}>Signing as: {account.full_name}</p>
                    <p style={{ fontSize: 10, color: 'var(--gray-500)' }}>{account.title} · {account.organization} · N={account.n} · e={account.e}</p>
                  </div>
                  <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--amber-400)', background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.25)', padding: '2px 8px', borderRadius: 4 }}>
                    {account.key_size_bits}-bit DEMO
                  </span>
                </div>

                {/* Drop zone */}
                <input ref={fileInputRef} type="file" accept=".pdf" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = '' }} />
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={e => { e.preventDefault(); setDragOver(true) }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  style={{
                    border: `2px dashed ${dragOver ? 'rgba(59,130,246,0.8)' : uploadedFile ? 'rgba(34,197,94,0.5)' : 'rgba(59,130,246,0.3)'}`,
                    borderRadius: 12, padding: '28px 20px', textAlign: 'center',
                    background: dragOver ? 'rgba(37,99,235,0.08)' : uploadedFile ? 'rgba(34,197,94,0.04)' : 'rgba(15,32,68,0.3)',
                    cursor: 'pointer', transition: 'all 0.2s', marginBottom: 16,
                  }}
                >
                  <div style={{ fontSize: 40, marginBottom: 8 }}>{uploadedFile ? '📄' : '📂'}</div>
                  {uploadedFile ? (
                    <>
                      <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--green-400)', marginBottom: 3 }}>{uploadedFile.name}</p>
                      <p style={{ fontSize: 11, color: 'var(--gray-500)' }}>{(uploadedFile.size / 1024).toFixed(1)} KB · Click to replace</p>
                    </>
                  ) : (
                    <>
                      <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--blue-300)', marginBottom: 4 }}>Click to browse or drag & drop</p>
                      <p style={{ fontSize: 11, color: 'var(--gray-500)', marginBottom: 10 }}>Supports .pdf files</p>
                    </>
                  )}
                </div>

                {/* Document preview */}
                <AnimatePresence>
                  {uploadedFile && (
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 16 }}>
                      <div style={{ background: '#fff', borderRadius: 10, overflow: 'hidden', boxShadow: '0 4px 24px rgba(0,0,0,0.4)' }}>
                        {/* Doc header */}
                        <div style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 16 }}>📄</span>
                          <span style={{ fontSize: 12, fontWeight: 600, color: '#1e3a8a' }}>{uploadedFile.name}</span>
                          <span style={{ marginLeft: 'auto', fontSize: 10, color: '#94a3b8' }}>{(uploadedFile.size / 1024).toFixed(1)} KB</span>
                        </div>
                        <iframe
                          src={URL.createObjectURL(toBlob(uploadedFile.bytes, 'application/pdf'))}
                          style={{ width: '100%', height: 260, border: 'none' }}
                          title="Original PDF Preview"
                        />
                        {/* Signature pending strip */}
                        <div style={{ background: '#fef9c3', borderTop: '1px solid #fde68a', padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 12 }}>✍️</span>
                          <p style={{ fontSize: 11, color: '#854d0e', fontWeight: 600 }}>Awaiting signature from: {account.full_name}</p>
                        </div>
                      </div>

                      {error && <ErrorBox msg={error} style={{ marginTop: 10 }} />}

                      <div style={{ marginTop: 14, display: 'flex', gap: 10 }}>
                        <Button onClick={() => { setUploadedFile(null); setStep('upload') }} variant="ghost" style={{ flex: 1 }}>
                          ← Change Document
                        </Button>
                        <Button onClick={handleSign} loading={loadingSign} style={{ flex: 2 }}>
                          ✍️ Apply Digital Signature
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}

          {/* ── DONE ── */}
          {step === 'done' && signedDoc && account && (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
              <div style={{ maxWidth: 720, margin: '0 auto' }}>
                <div style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.35)', borderRadius: 14, padding: '20px 24px', marginBottom: 20 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                    <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'rgba(34,197,94,0.15)', border: '2px solid var(--green-400)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>✅</div>
                    <div>
                      <p style={{ fontSize: 16, fontWeight: 800, color: 'var(--green-400)' }}>Document Signed Successfully</p>
                      <p style={{ fontSize: 11, color: 'var(--gray-500)' }}>Signed at {signedDoc.signedAt}</p>
                    </div>
                    <Button onClick={handleDownload} variant="ghost" style={{ marginLeft: 'auto', fontSize: 12 }}>
                      ⬇ Download Signed PDF
                    </Button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 14 }}>
                    <KV label="Signer" value={account.full_name} />
                    <KV label="File" value={signedDoc.fileName} />
                    <KV label="Algorithm" value={`RSA ${account.key_size_bits}-bit`} warn />
                  </div>

                  <div>
                    <p style={{ fontSize: 10, color: 'var(--gray-500)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Digital Signature (Hex)</p>
                    <div style={{ background: 'rgba(0,0,0,0.3)', borderRadius: 6, padding: '8px 10px', fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--blue-300)', wordBreak: 'break-all', lineHeight: 1.6 }}>
                      {signedDoc.signResponse.signature_hex}
                    </div>
                  </div>

                  <div style={{ marginTop: 10 }}>
                    <p style={{ fontSize: 10, color: 'var(--gray-500)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Content Hash (SHA-256)</p>
                    <div style={{ background: 'rgba(0,0,0,0.3)', borderRadius: 6, padding: '8px 10px', fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--green-400)', wordBreak: 'break-all' }}>
                      {signedDoc.contentHash}
                    </div>
                  </div>
                </div>

                {/* PDF preview */}
                <div style={{ background: '#fff', borderRadius: 10, overflow: 'hidden', boxShadow: '0 4px 24px rgba(0,0,0,0.4)' }}>
                  <div style={{ background: '#f1f5f9', borderBottom: '1px solid #e2e8f0', padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span>📄</span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#1e3a8a' }}>Signed PDF Preview</span>
                  </div>
                  <iframe src={signedDoc.pdfUrl} style={{ width: '100%', height: 400, border: 'none' }} title="Signed PDF" />
                </div>

                <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
                  <Button onClick={() => { setStep('upload'); setUploadedFile(null); setSignedDoc(null) }} variant="ghost" style={{ flex: 1 }}>
                    Sign Another Document
                  </Button>
                </div>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  )
}

function FormField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label style={{ fontSize: 11, color: 'var(--gray-400)', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', display: 'block', marginBottom: 5 }}>{label}</label>
      <input
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{ width: '100%', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(59,130,246,0.25)', borderRadius: 8, padding: '9px 12px', color: '#fff', fontSize: 13, fontFamily: 'var(--font-sans)', outline: 'none' }}
      />
    </div>
  )
}

function KV({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 6, padding: '7px 10px' }}>
      <p style={{ fontSize: 9, color: 'var(--gray-600)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 2 }}>{label}</p>
      <p style={{ fontSize: 11, fontWeight: 600, color: warn ? 'var(--amber-400)' : 'var(--gray-200)', wordBreak: 'break-all' }}>{value}</p>
    </div>
  )
}

function ErrorBox({ msg, style }: { msg: string; style?: React.CSSProperties }) {
  return (
    <div style={{ padding: '10px 14px', background: 'rgba(185,28,28,0.15)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 8, marginBottom: 14, ...style }}>
      <p style={{ fontSize: 12, color: 'var(--red-400)' }}>⚠ {msg}</p>
    </div>
  )
}
