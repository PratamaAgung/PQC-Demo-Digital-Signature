import axios from 'axios'

const api = axios.create({ baseURL: `http://${window.location.hostname}:8000` })

export interface RegisterRequest {
  full_name: string
  organization: string
  title: string
  email: string
}

export interface RegisterResponse {
  full_name: string
  organization: string
  title: string
  email: string
  n: number
  e: number
  key_size_bits: number
  public_key_pem: string
  registered_at: string
}

export interface SignResponse {
  signature_hex: string
  signature_b64: string
  signer: string
  key_type: 'legitimate' | 'recovered'
  n: number
  e: number
}

export interface FactorResponse {
  p: number
  q: number
  d: number
  steps: string[]
  quantum_ms: number
  classical_estimate_years: number
  classical_estimate_label: string
  recovered_d: number
}

export interface VerifyStep {
  label: string
  detail: string
  ok: boolean
}

export interface VerifyResponse {
  valid: boolean
  steps: VerifyStep[]
  content_hash: string
  expected_hash: string
  recovered_value: string
  signer_n: number
  signer_e: number
}

export const registerAccount = (data: RegisterRequest): Promise<RegisterResponse> =>
  api.post('/api/register', data).then(r => r.data)

export const signDoc = (content_hash: string, signer: string, use_recovered = false): Promise<SignResponse> =>
  api.post('/api/sign', { content_hash, signer, use_recovered }).then(r => r.data)

export const factorKey = (): Promise<FactorResponse> =>
  api.post('/api/factor-key').then(r => r.data)

export const verifyDoc = (content_hash: string, signature_b64: string): Promise<VerifyResponse> =>
  api.post('/api/verify', { content_hash, signature_b64 }).then(r => r.data)

export const getState = () => api.get('/api/state').then(r => r.data)
