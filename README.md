# SafeVoice — Confidential Student Grievance & Resolution Portal

SafeVoice is a full-stack MERN application that enables students to register, log in via Gmail OTP, submit personal or general campus complaints anonymously or with their identity, attach supporting proof (images/PDFs), track resolution status, discuss each issue in a dedicated thread, and consult a privacy-safe resolution assistant backed by anonymized resolved cases.

---

## Features & Functionality

### Student Portal (`/`)
1. **Account Registration**: Students register with Admission Number (`admnno`), Name, Class, Section, and Gmail.
2. **OTP Login**: Two-step login via Gmail OTP (demo OTP is printed in the backend terminal).
3. **Anonymous / Identified Reporting**: Toggle identity visibility per complaint before submission.
4. **Proof Upload**: Upload images or PDFs as evidence using `multer`.
5. **Personal Dashboard**: View only your own complaints, current status (`Pending`, `In Review`, `Resolved`), and official admin resolutions.
6. **Per-Issue Discussion Assistant**: Select any complaint you raised and chat inside that issue's thread. It matches keywords against *other resolved* complaints while strictly stripping PII (`studentName`, `rollNumber`, `studentId`, `proofPath`).

### Admin Portal (`/admin`)
1. **Protected Route**: Separate `/admin` URL with single-account login (`ADMIN_EMAIL` / `ADMIN_PASSWORD`) and Bearer token authentication.
2. **Triage & Resolution**: View all complaints, open uploaded proof files, update status, and post written resolution notes visible to the submitting student.

---

## Technologies Used
- **Frontend**: React.js (Vite), Axios, CSS3 (Responsive Red & White UI)
- **Backend**: Node.js, Express.js, Multer, Crypto, dotenv, CORS
- **Database**: MongoDB Atlas & Mongoose

---

## Application Architecture

```text
safevoice/
├── backend/
│   ├── models/
│   │   ├── Complaint.js      # Complaint schema + status, resolution & per-issue messages
│   │   └── Student.js        # Student account schema
│   ├── uploads/              # Uploaded proof files (excluded from git)
│   ├── .env                  # PORT, MONGO_URI, ADMIN_EMAIL, ADMIN_PASSWORD
│   └── server.js             # Express API, OTP, auth middleware, uploads & chat routes
├── frontend/
│   └── src/
│       ├── App.jsx           # Student Auth, Dashboard, Per-Issue Chat & /admin Portal
│       └── App.css           # Responsive Red & White UI
└── README.md



## Setup & Installation

### 1. Backend
```bash
cd backend
npm install
```

Create `backend/.env`:
```env
PORT=5001
MONGO_URI=<your-mongodb-atlas-connection-string>
ADMIN_EMAIL=admin@safevoice.edu
ADMIN_PASSWORD=admin123
```

Start the backend:
```bash
node server.js
```

### 2. Frontend
```bash
cd ../frontend
npm install
npm run dev
```

---

## Known Limitations
- Demo OTPs are logged to the backend console rather than sent over live Gmail SMTP.
- Auth tokens and OTPs are stored in memory (restarting `server.js` clears active sessions).
- Proof uploads are stored locally in `backend/uploads/` rather than private cloud object storage (e.g., S3).

---

## AI Development Experience (Code0 VS Code Extension)
During development, I used the **CodeZero (Code0)** VS Code extension (connected to the `OpenRouter · free` provider) to inspect, audit, and update the indexed `safevoice` repository:

1. **Architecture & Model Wiring**: Used Code0 Chat to trace how `backend/server.js`, `models/Complaint.js`, and `frontend/src/App.jsx` connect over Axios and Mongoose; independently verified route handlers and schema fields (`status`, `resolution`, `messages`), confirming end-to-end complaint and chat persistence.
2. **Per-Issue Chat Privacy Audit**: Used Code0 to inspect `POST /api/complaints/:id/chat` and verified the ownership filter (`studentId`) plus `.select('category subject description resolution -_id').lean()` projection, confirming PII (`studentId`, `studentName`, `rollNumber`) and `proofPath` are excluded from similar-case matches.
3. **Port & Environment Hygiene**: Used Code0 to audit `PORT=5001` references across `backend/.env`, `backend/server.js`, and `frontend/src/App.jsx`, and verified `.gitignore` excludes `backend/.env` before pushing to GitHub.
4. **Health Check Endpoint**: Used Code0 to add a read-only `GET /api/health` endpoint in `backend/server.js` returning `{ status: 'ok', timestamp }`, allowing quick liveness checks on port `5001` without authentication or database queries.
