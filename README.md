# Nyeri Community Reporter

> An AI-powered civic issue reporting platform for Nyeri Town, Kenya. Citizens report community issues (potholes, garbage, security concerns, etc.) with photos and GPS location. Ward administrators triage, prioritize, and track issues to resolution — with full transparency back to the citizen.

**Final Year Project** — Full-stack web application with machine learning and computer vision.

---

## 🎯 What It Does

- **Citizens** register, report issues with photos + GPS location, upvote issues they care about, and track resolution in real time.
- **Administrators** see a prioritized queue (AI-ranked), can bulk-update statuses, export CSVs, and run AI-powered duplicate detection.
- **AI** classifies each report's category and urgency using trained SVM models, detects image content via CLIP (OpenAI), and groups near-identical reports.

---

## 🏗️ Architecture

Three services in a microservice pattern:
┌──────────────┐ ┌──────────────┐ ┌────────────────┐
│ React SPA │────────▶│ Node API │────────▶│ Python AI │
│ (Vite) │ HTTPS │ (Express) │ HTTP │ (FastAPI) │
└──────────────┘ └──────┬───────┘ └────────────────┘
│
▼
┌───────────────┐
│ PostgreSQL │
│ (Prisma) │
└───────────────┘


| Service | Tech | Purpose |
|---------|------|---------|
| **client** | React, Vite, Tailwind, Framer Motion | Citizen + admin UI |
| **server** | Node.js, Express, Prisma | REST API, auth, file uploads |
| **ai-service** | Python, FastAPI, scikit-learn, CLIP | ML classification + duplicate detection |
| **database** | PostgreSQL (Prisma Cloud) | Persistent storage |

---

## 🧠 AI Models

### Text Classification (scikit-learn)
- **Category classifier:** TF-IDF + Linear SVM (6 classes)
- **Urgency classifier:** TF-IDF + Linear SVM (3 levels) + rule-based safety overrides
- **Trained on:** 402 synthetic + 48 real-world held-out examples
- **Test accuracy:** 92% category, 92% urgency (synthetic); 71% / 56% (real-world)
- **CV:** 5-fold cross-validation

### Image Classification (OpenAI CLIP)
- **Model:** `openai/clip-vit-base-patch32`
- **Method:** Zero-shot classification against category prompts
- **Confidence:** Top-1 score with all class scores returned
- **Duplicate detection:** Cosine similarity on 512-dim embeddings

### Safety Overrides
- **Layer:** Post-ML rule-based safety net
- **Purpose:** Guarantee life-critical reports (live wires, deaths, children in danger) are flagged as emergencies even if the ML model misses them
- **Patterns:** 14 emergency regex patterns + 6 urgent patterns

---

## 📁 Project Structure
community-reporter/
├── client/ # React frontend
│ ├── src/
│ │ ├── api/ # Axios config + image URL helper
│ │ ├── components/ # Layout, Footer, ErrorBoundary, Skeleton
│ │ ├── context/ # AuthContext, ThemeContext
│ │ ├── pages/ # Home, Login, Register, ReportIssue, MyIssues
│ │ ├── pages/admin/ # AdminDashboard, AdminMap
│ │ └── utils/ # Urgency classifier (client-side preview)
│ └── ...
├── server/ # Express backend
│ ├── prisma/ # Schema + migrations
│ ├── src/
│ │ ├── config/ # db, bootstrapAdmin
│ │ ├── controllers/ # issueController, authController, duplicateController
│ │ ├── middleware/ # auth, upload (multer)
│ │ ├── routes/ # authRoutes, issueRoutes
│ │ ├── services/ # urgencyService
│ │ └── validators/ # authValidator
│ ├── uploads/ # User-uploaded images (gitignored)
│ ├── seed.js # Seed categories + test users
│ └── ...
├── ai-service/ # Python AI service
│ ├── data/ # Training + test datasets
│ ├── models/ # Trained .joblib models + metrics
│ ├── notebooks/ # Evaluation notebook (for defense)
│ ├── training/ # Dataset generator + training scripts
│ ├── main.py # FastAPI app
│ ├── image_classifier.py # CLIP integration
│ └── urgency_safety.py # Safety override rules
└── README.md


---

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- Python 3.11+
- PostgreSQL (or Prisma Cloud account)

### 1. Server setup

```bash
cd server
npm install
cp .env.example .env
# Edit .env with your DATABASE_URL, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npx prisma db push
npx prisma generate
node seed.js
npm run dev

Server runs at http://localhost:5000.

2. AI service setup
cd ai-service
python -m venv venv
source venv/Scripts/activate    # Windows: venv\Scripts\activate
pip install -r requirements.txt
python training/generate_dataset.py
python training/train_text.py
uvicorn main:app --reload --port 8000

AI service runs at http://localhost:8000 (interactive docs at /docs).
cd client
npm install
cp .env.example .env
npm run dev

Client runs at http://localhost:5173

Admin: admin@nyeri.go.ke / Admin@123 (change in .env before deploying)

Citizen: citizen@test.com / Test@123

AI Model Metrics
Classifier	Accuracy	Weighted F1	CV F1 (5-fold)
Category (synthetic)	0.926	0.924	0.950 ± 0.014
Category (real-world)	0.708	0.707	—
Urgency (synthetic)	0.926	0.921	0.911 ± 0.038
Urgency (real-world)	0.562	0.566	—
Confusion matrices and full metrics in ai-service/models/.

Security
Passwords hashed with bcrypt (12 rounds)

JWT authentication with 7-day expiry

Role-based access control (citizen / admin)

express-validator for input validation on every mutation

helmet for HTTP security headers

express-rate-limit on auth endpoints and issue creation

File upload validated by MIME type + 5MB size limit

No credentials in source — all secrets via .env

License
Academic project — not for commercial distribution.


**Save.**

**This README is a huge rubric point.** Now delete the old default `README.md` if there was one (the Vite default), and this is the only one left.

---

## 🔧 D8.6 — Fix Leaflet Map Dark Mode (5 min)

**Open `client/src/pages/admin/AdminMap.jsx`.**

**Find the `<TileLayer>` component** — it looks like:

```jsx
<TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
  attribution='&copy; OpenStreetMap contributors' />


  