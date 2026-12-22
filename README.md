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
