# PQC Demo — RSA Digital Signature Compromise

Educational demonstration for executive awareness about Post-Quantum Cryptography (PQC).

> ⚠️ **This uses a ~32-bit reduced-size RSA key for demonstration only. Never use small keys in production.**

---

## Quick Start

### 1. Backend (FastAPI + Python)

```bash
# Already set up — just run:
./start-backend.sh
```

Or manually:
```bash
cd backend
./venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 2. Frontend (React + TypeScript)

```bash
./start-frontend.sh
```

Or manually:
```bash
cd frontend
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## Demo Flow

| Step | Action | What Happens |
|------|--------|--------------|
| 1 | Generate Certificate | RSA key pair generated, public key displayed |
| 2 | Sign Document | Board approval for IDR 100B signed & verified ✅ |
| 3 | Simulate Quantum Era | Modulus factored → private key recovered |
| 4 | Forge Document | Amount changed to IDR 8T, forged sig passes ✅ |

## Tech Stack

- **Frontend**: React 18 + TypeScript + Vite + Framer Motion
- **Backend**: FastAPI + Python 3 (pure-Python toy RSA arithmetic)
- **Algorithm**: Trial division on a ~32-bit modulus (Shor's Algorithm analogy)
