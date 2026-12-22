const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
require('dotenv').config();

const Complaint = require('./models/Complaint');
const Student = require('./models/Student');

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch((err) => console.error('❌ MongoDB Error:', err));

// Multer setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

// --- Single Admin Account + In-memory Auth Stores ---
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@safevoice.edu').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const adminTokens = new Set();
const studentTokens = new Map(); // token -> studentId
const otpStore = new Map();      // gmail -> { otp, expires }

// --- Auth Middlewares ---
const requireAdmin = (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token || !adminTokens.has(token)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
};

const requireStudent = (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const studentId = studentTokens.get(token);
  if (!token || !studentId) {
    return res.status(401).json({ error: 'Please login again' });
  }
  req.studentId = studentId;
  next();
};

// ===================== STUDENT AUTH ROUTES =====================

// POST: Create Student Account
app.post('/api/student/register', async (req, res) => {
  try {
    const { admnno, name, className, sec, gmail } = req.body;
    const cleanGmail = gmail.trim().toLowerCase();

    const exists = await Student.findOne({ $or: [{ gmail: cleanGmail }, { admnno }] });
    if (exists) {
      return res.status(400).json({ error: 'Account with this Gmail or Admn No already exists.' });
    }

    const student = new Student({ admnno, name, className, sec, gmail: cleanGmail });
    await student.save();
    res.status(201).json({ message: 'Account created! You can now login with OTP.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create account.' });
  }
});

// POST: Request Gmail OTP
app.post('/api/student/send-otp', async (req, res) => {
  try {
    const cleanGmail = (req.body.gmail || '').trim().toLowerCase();
    const student = await Student.findOne({ gmail: cleanGmail });
    if (!student) {
      return res.status(404).json({ error: 'No account found with this Gmail.' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore.set(cleanGmail, { otp, expires: Date.now() + 5 * 60 * 1000 });

    console.log(`\n🔐 OTP for ${cleanGmail}: ${otp}\n`);
    res.json({ message: 'OTP sent! (Check backend terminal for demo OTP)' });
  } catch {
    res.status(500).json({ error: 'Failed to send OTP.' });
  }
});

// POST: Verify OTP & Login
app.post('/api/student/verify-otp', async (req, res) => {
  try {
    const cleanGmail = (req.body.gmail || '').trim().toLowerCase();
    const record = otpStore.get(cleanGmail);

    if (!record || record.otp !== req.body.otp || Date.now() > record.expires) {
      return res.status(401).json({ error: 'Invalid or expired OTP.' });
    }

    const student = await Student.findOne({ gmail: cleanGmail });
    otpStore.delete(cleanGmail);

    const token = crypto.randomBytes(24).toString('hex');
    studentTokens.set(token, student._id.toString());

    res.json({ token, student });
  } catch {
    res.status(500).json({ error: 'Login failed.' });
  }
});

// GET: Get Logged-in Student's Own Complaints
app.get('/api/student/complaints', requireStudent, async (req, res) => {
  try {
    const complaints = await Complaint.find({ studentId: req.studentId }).sort({ createdAt: -1 });
    res.json(complaints);
  } catch {
    res.status(500).json({ error: 'Failed to fetch your complaints.' });
  }
});

// POST: Per-Issue Discussion Thread (Only owning student can access)
app.post('/api/complaints/:id/chat', requireStudent, async (req, res) => {
  try {
    const text = (req.body.message || '').trim();
    if (!text) return res.status(400).json({ error: 'Message is required.' });

    const complaint = await Complaint.findOne({ _id: req.params.id, studentId: req.studentId });
    if (!complaint) return res.status(404).json({ error: 'Complaint not found.' });

    complaint.messages.push({ sender: 'student', text, matches: [] });

    // Search ONLY other resolved complaints, strictly excluding PII & proof fields
    const resolved = await Complaint.find({
      status: 'Resolved',
      _id: { $ne: complaint._id }
    })
      .select('category subject description resolution -_id')
      .lean();

    const stopWords = new Set(['the', 'is', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'and', 'or', 'my', 'i', 'how', 'was', 'what', 'about', 'with', 'can', 'are']);
    const seed = `${complaint.subject} ${complaint.description} ${text}`.toLowerCase();
    const keywords = seed
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w));

    const matches = resolved
      .map((c) => {
        const hay = `${c.category} ${c.subject} ${c.description} ${c.resolution}`.toLowerCase();
        const score = keywords.reduce((sum, kw) => sum + (hay.includes(kw) ? 1 : 0), 0);
        return { ...c, score };
      })
      .filter((c) => c.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(({ category, subject, resolution }) => ({
        category,
        subject,
        resolution: resolution || 'Resolved by administration.'
      }));

    let reply = `Current status for "${complaint.subject}": ${complaint.status}.`;
    if (complaint.resolution) {
      reply += ` Admin note: ${complaint.resolution}.`;
    }
    if (matches.length > 0) {
      reply += ' Similar resolved cases (anonymized):';
    } else {
      reply += ' No similar resolved cases matched yet; you can continue discussing next steps here.';
    }

    complaint.messages.push({ sender: 'assistant', text: reply, matches });
    await complaint.save();

    res.json({ messages: complaint.messages });
  } catch {
    res.status(500).json({ error: 'Failed to send message.' });
  }
});

// ===================== COMPLAINT ROUTES =====================

// POST: Submit a Complaint (Logged-in Student)
app.post('/api/complaints', requireStudent, upload.single('proof'), async (req, res) => {
  try {
    const student = await Student.findById(req.studentId);
    const { isAnonymous, category, subject, description } = req.body;
    const anon = isAnonymous === 'true';

    const newComplaint = new Complaint({
      studentId: student._id,
      isAnonymous: anon,
      studentName: anon ? 'Anonymous' : student.name,
      rollNumber: anon ? 'Hidden' : `${student.admnno} (${student.className}-${student.sec})`,
      category,
      subject,
      description,
      proofPath: req.file ? `/uploads/${req.file.filename}` : null
    });

    await newComplaint.save();
    res.status(201).json({ message: 'Complaint submitted!', id: newComplaint._id });
  } catch {
    res.status(500).json({ error: 'Failed to submit complaint.' });
  }
});

// GET: Public Track by ID (optional fallback)
app.get('/api/complaints/track/:id', async (req, res) => {
  try {
    const c = await Complaint.findById(req.params.id).select('category subject status resolution createdAt');
    if (!c) return res.status(404).json({ error: 'Tracking ID not found' });
    res.json(c);
  } catch {
    res.status(400).json({ error: 'Invalid Tracking ID' });
  }
});

// ===================== ADMIN ROUTES =====================

app.post('/api/admin/login', (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';
  if (email !== ADMIN_EMAIL || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Invalid admin credentials' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  adminTokens.add(token);
  res.json({ token });
});

app.get('/api/complaints', requireAdmin, async (req, res) => {
  try {
    const complaints = await Complaint.find().sort({ createdAt: -1 });
    res.json(complaints);
  } catch {
    res.status(500).json({ error: 'Failed to fetch complaints.' });
  }
});

app.patch('/api/complaints/:id', requireAdmin, async (req, res) => {
  try {
    const { status, resolution } = req.body;
    const update = {};
    if (status !== undefined) update.status = status;
    if (resolution !== undefined) update.resolution = resolution;

    const updated = await Complaint.findByIdAndUpdate(req.params.id, update, { new: true });
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Failed to update complaint.' });
  }
});

// POST: Privacy-Safe Resolution Chatbot (Matches Resolved Complaints, Zero PII)
app.post('/api/chat', requireStudent, async (req, res) => {
  try {
    const query = (req.body.message || '').trim().toLowerCase();
    if (!query) {
      return res.status(400).json({ error: 'Please enter a question.' });
    }

    const resolved = await Complaint.find({ status: 'Resolved' })
      .select('category subject description resolution createdAt -_id')
      .lean();

    if (resolved.length === 0) {
      return res.json({
        reply: 'No resolved cases are available in the knowledge base yet. You can submit a new complaint under "+ New Complaint".',
        matches: []
      });
    }

    const stopWords = new Set(['the', 'is', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'and', 'or', 'my', 'i', 'how', 'was', 'what', 'about', 'with', 'can', 'are']);
    const keywords = query
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w));

    const scored = resolved
      .map((c) => {
        const text = `${c.category} ${c.subject} ${c.description} ${c.resolution}`.toLowerCase();
        const score = keywords.reduce((sum, kw) => sum + (text.includes(kw) ? 1 : 0), 0);
        return { ...c, score };
      })
      .filter((c) => c.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    if (scored.length === 0) {
      return res.json({
        reply: 'I could not find a past resolved case matching your issue. Please submit a new complaint—you can stay completely anonymous.',
        matches: []
      });
    }

    const reply = `I found ${scored.length} similar resolved case(s). All personal details are hidden for privacy:`;
    const matches = scored.map(({ category, subject, resolution, createdAt }) => ({
      category,
      subject,
      resolution: resolution || 'Resolved by the administration.',
      date: createdAt
    }));

    res.json({ reply, matches });
  } catch {
    res.status(500).json({ error: 'Assistant failed to search resolved cases.' });
  }
});

const PORT = process.env.PORT || 5001;

// Simple health-check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
