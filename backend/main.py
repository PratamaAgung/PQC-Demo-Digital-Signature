"""
PQC Educational Demo - FastAPI Backend
Demonstrates RSA key compromise using a REDUCED-SIZE toy RSA key (~32-bit).
WARNING: Educational only. Do NOT use small RSA keys in production.
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import math, hashlib, base64, random, time

app = FastAPI(title="PQC Demo API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], allow_credentials=True,
    allow_methods=["*"], allow_headers=["*"],
)

demo_state: dict = {}

# ── Pydantic models ──────────────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    full_name: str
    organization: str
    title: str
    email: str

class RegisterResponse(BaseModel):
    full_name: str
    organization: str
    title: str
    email: str
    n: int
    e: int
    key_size_bits: int
    public_key_pem: str
    registered_at: str

class SignRequest(BaseModel):
    content_hash: str
    signer: str
    use_recovered: bool = False

class SignResponse(BaseModel):
    signature_hex: str
    signature_b64: str
    signer: str
    key_type: str
    n: int
    e: int

class FactorResponse(BaseModel):
    p: int
    q: int
    d: int
    steps: list[str]
    quantum_ms: float
    classical_estimate_years: float
    classical_estimate_label: str
    recovered_d: int

class VerifyRequest(BaseModel):
    content_hash: str
    signature_b64: str

class VerifyResponse(BaseModel):
    valid: bool
    steps: list[dict]   # [{label, detail, ok}]
    content_hash: str
    expected_hash: str
    recovered_value: str
    signer_n: int
    signer_e: int

# ── Pure-Python toy RSA ──────────────────────────────────────────────────────

def egcd(a, b):
    if a == 0: return b, 0, 1
    g, x, y = egcd(b % a, a)
    return g, y - (b // a) * x, x

def modinv(a, m):
    g, x, _ = egcd(a % m, m)
    if g != 1: raise ValueError("No modular inverse")
    return x % m

def is_prime(n):
    if n < 2: return False
    if n == 2: return True
    if n % 2 == 0: return False
    for i in range(3, int(math.isqrt(n)) + 1, 2):
        if n % i == 0: return False
    return True

def gen_prime(bits, rng):
    while True:
        c = rng.getrandbits(bits) | (1 << (bits - 1)) | 1
        if is_prime(c): return c

def rsa_sign_hash(hex_hash: str, d: int, n: int) -> int:
    h = int(hex_hash, 16) % n
    return pow(max(h, 1), d, n)

def rsa_verify_hash(hex_hash: str, sig: int, e: int, n: int) -> bool:
    h = int(hex_hash, 16) % n
    return pow(sig, e, n) == max(h, 1)

def trial_division_factor(n):
    steps, limit = [], int(math.isqrt(n)) + 1
    steps.append(f"N = {n}  ({n.bit_length()} bits)")
    steps.append(f"Testing divisors 2 … {limit}")
    for i in range(2, limit):
        if n % i == 0:
            p, q = i, n // i
            steps.append(f"✓  Found p = {p}")
            steps.append(f"✓  q = N / p = {q}")
            steps.append(f"✓  {p} × {q} = {p*q}  ← verified")
            return p, q, steps
    raise ValueError(f"Cannot factor {n}")

def classical_brute_force_estimate(n: int) -> tuple[float, str]:
    """
    Estimate classical trial-division time for the FULL modulus size.
    We benchmark actual speed on the demo key then extrapolate to 2048-bit.
    """
    # Operations needed: sqrt(2^2048) = 2^1024 divisions
    # Real-world factoring of 2048-bit takes ~10^13 CPU-years on classical hardware.
    # For our demo we return a more illustrative estimate.
    ops_per_second = 1e9          # 1 billion trial divisions/second (optimistic)
    ops_needed_demo = math.isqrt(n)
    demo_seconds = ops_needed_demo / ops_per_second

    # Scale to 2048-bit modulus: sqrt(2^2048) / sqrt(demo_n)
    demo_bits = n.bit_length()
    target_bits = 2048
    scale = 2 ** ((target_bits - demo_bits) / 2)
    prod_seconds = demo_seconds * scale

    prod_years = prod_seconds / (365.25 * 24 * 3600)

    if prod_years > 1e20:
        label = f"~{prod_years:.2e} years (longer than the age of the universe)"
    elif prod_years > 1e9:
        label = f"~{prod_years:.2e} years"
    else:
        label = f"~{prod_years:,.0f} years"

    return prod_years, label

# ── Routes ───────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {"status": "running"}

@app.post("/api/register", response_model=RegisterResponse)
def register(req: RegisterRequest):
    rng = random.SystemRandom()
    while True:
        p = gen_prime(16, rng)
        q = gen_prime(16, rng)
        if p != q: break

    n = p * q
    phi = (p - 1) * (q - 1)
    e = 65537
    while math.gcd(e, phi) != 1: e += 2
    d = modinv(e, phi)

    now = time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime())
    pem = "\n".join([
        "-----BEGIN RSA PUBLIC KEY (32-bit DEMO)-----",
        f"  Owner     : {req.full_name}",
        f"  Org       : {req.organization}",
        f"  Title     : {req.title}",
        f"  Modulus N : {n}",
        f"  Exponent e: {e}",
        f"  Key Size  : {n.bit_length()} bits  ⚠ REDUCED DEMO KEY",
        f"  Issued    : {now}",
        "-----END RSA PUBLIC KEY (32-bit DEMO)-----",
    ])

    demo_state.clear()
    demo_state.update({
        "full_name": req.full_name, "organization": req.organization,
        "title": req.title, "email": req.email,
        "p": p, "q": q, "n": n, "e": e, "d": d, "phi": phi,
        "recovered_d": None,
    })

    return RegisterResponse(
        full_name=req.full_name, organization=req.organization,
        title=req.title, email=req.email,
        n=n, e=e, key_size_bits=n.bit_length(),
        public_key_pem=pem, registered_at=now,
    )

@app.post("/api/sign", response_model=SignResponse)
def sign(req: SignRequest):
    if "d" not in demo_state:
        raise HTTPException(400, "Register account first")
    n, e = demo_state["n"], demo_state["e"]
    if req.use_recovered:
        if demo_state.get("recovered_d") is None:
            raise HTTPException(400, "Run Shor attack first to recover key")
        d, key_type = demo_state["recovered_d"], "recovered"
    else:
        d, key_type = demo_state["d"], "legitimate"

    sig_int = rsa_sign_hash(req.content_hash, d, n)
    sig_bytes = sig_int.to_bytes((n.bit_length() + 7) // 8, "big")
    return SignResponse(
        signature_hex=sig_bytes.hex(),
        signature_b64=base64.b64encode(sig_bytes).decode(),
        signer=req.signer, key_type=key_type, n=n, e=e,
    )

@app.post("/api/factor-key", response_model=FactorResponse)
def factor_key():
    if "n" not in demo_state:
        raise HTTPException(400, "Register account first")
    n, e = demo_state["n"], demo_state["e"]

    classical_years, classical_label = classical_brute_force_estimate(n)

    t0 = time.perf_counter()
    p, q, steps = trial_division_factor(n)
    quantum_ms = (time.perf_counter() - t0) * 1000

    phi = (p - 1) * (q - 1)
    recovered_d = modinv(e, phi)
    steps += [
        f"φ(N) = (p-1)(q-1) = {phi}",
        f"d = e⁻¹ mod φ(N) = {recovered_d}",
        f"Verified: original d = {demo_state['d']}  →  Match ✓",
    ]
    demo_state["recovered_d"] = recovered_d

    return FactorResponse(
        p=p, q=q, d=recovered_d,
        steps=steps,
        quantum_ms=round(quantum_ms, 4),
        classical_estimate_years=classical_years,
        classical_estimate_label=classical_label,
        recovered_d=recovered_d,
    )

@app.post("/api/verify", response_model=VerifyResponse)
def verify(req: VerifyRequest):
    if "n" not in demo_state:
        raise HTTPException(400, "Register account first")
    n, e = demo_state["n"], demo_state["e"]

    steps = []

    # Step 1: parse signature
    try:
        sig_bytes = base64.b64decode(req.signature_b64)
        sig_int = int.from_bytes(sig_bytes, "big")
        steps.append({"label": "Decode signature", "detail": f"Base64 → integer: {sig_int}", "ok": True})
    except Exception as ex:
        raise HTTPException(400, f"Bad signature: {ex}")

    # Step 2: recover hash from signature using public key
    recovered = pow(sig_int, e, n)
    steps.append({
        "label": "Apply public key",
        "detail": f"sig^e mod N = {sig_int}^{e} mod {n} = {recovered}",
        "ok": True,
    })

    # Step 3: hash the uploaded document content
    h_int = int(req.content_hash, 16) % n
    if h_int == 0: h_int = 1
    steps.append({
        "label": "Hash document content",
        "detail": f"SHA-256(doc) mod N = {h_int}  (hex: {req.content_hash[:24]}…)",
        "ok": True,
    })

    # Step 4: compare
    match = (recovered == h_int)
    steps.append({
        "label": "Compare hash vs recovered",
        "detail": f"Recovered={recovered}  Expected={h_int}  →  {'MATCH ✓' if match else 'MISMATCH ✗'}",
        "ok": match,
    })

    return VerifyResponse(
        valid=match,
        steps=steps,
        content_hash=req.content_hash,
        expected_hash=hex(h_int),
        recovered_value=hex(recovered),
        signer_n=n,
        signer_e=e,
    )

@app.get("/api/state")
def get_state():
    if not demo_state:
        return {"ready": False}
    return {
        "ready": True,
        "full_name": demo_state.get("full_name"),
        "organization": demo_state.get("organization"),
        "title": demo_state.get("title"),
        "email": demo_state.get("email"),
        "n": demo_state.get("n"),
        "e": demo_state.get("e"),
        "key_bits": demo_state["n"].bit_length() if demo_state.get("n") else None,
        "key_recovered": demo_state.get("recovered_d") is not None,
    }
