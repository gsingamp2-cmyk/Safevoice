import { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

const API_URL = 'http://localhost:5001';

function App() {
  const isAdminRoute = window.location.pathname === '/admin';

  // --- ADMIN STATE ---
  const [adminToken, setAdminToken] = useState(localStorage.getItem('adminToken') || '');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [allComplaints, setAllComplaints] = useState([]);
  const [resDrafts, setResDrafts] = useState({});

  // --- STUDENT AUTH STATE ---
  const [authTab, setAuthTab] = useState('login'); // 'login' | 'register'
  const [studentToken, setStudentToken] = useState(localStorage.getItem('studentToken') || '');
  const [student, setStudent] = useState(() => {
    const saved = localStorage.getItem('studentData');
    return saved ? JSON.parse(saved) : null;
  });

  // Register Form
  const [admnno, setAdmnno] = useState('');
  const [name, setName] = useState('');
  const [className, setClassName] = useState('');
  const [sec, setSec] = useState('');
  const [regGmail, setRegGmail] = useState('');

  // OTP Login Form
  const [loginGmail, setLoginGmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  // --- STUDENT DASHBOARD STATE ---
  const [dashTab, setDashTab] = useState('my'); // 'my' | 'new' | 'chat'
  const [myComplaints, setMyComplaints] = useState([]);
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [category, setCategory] = useState('Personal');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [proof, setProof] = useState(null);
  const [submitMsg, setSubmitMsg] = useState('');

  // Per-Issue Chatbot State
  const [selectedIssueId, setSelectedIssueId] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  // Fetch Admin Complaints
  const fetchAllComplaints = async (tok = adminToken) => {
    try {
      const res = await axios.get(`${API_URL}/api/complaints`, {
        headers: { Authorization: `Bearer ${tok}` }
      });
      setAllComplaints(res.data);
      const drafts = {};
      res.data.forEach((c) => { drafts[c._id] = c.resolution || ''; });
      setResDrafts(drafts);
    } catch {
      localStorage.removeItem('adminToken');
      setAdminToken('');
    }
  };

  // Fetch Student's Own Complaints
  const fetchMyComplaints = async (tok = studentToken) => {
    try {
      const res = await axios.get(`${API_URL}/api/student/complaints`, {
        headers: { Authorization: `Bearer ${tok}` }
      });
      setMyComplaints(res.data);
      if (res.data.length > 0 && !selectedIssueId) {
        setSelectedIssueId(res.data[0]._id);
      }
    } catch {
      logoutStudent();
    }
  };

  useEffect(() => {
    if (isAdminRoute && adminToken) fetchAllComplaints(adminToken);
  }, [isAdminRoute, adminToken]);

  useEffect(() => {
    if (!isAdminRoute && studentToken) fetchMyComplaints(studentToken);
  }, [isAdminRoute, studentToken]);

  // --- STUDENT HANDLERS ---
  const handleRegister = async (e) => {
    e.preventDefault();
    setAuthMsg('');
    try {
      const res = await axios.post(`${API_URL}/api/student/register`, {
        admnno, name, className, sec, gmail: regGmail
      });
      setAuthMsg(`✅ ${res.data.message}`);
      setLoginGmail(regGmail);
      setAuthTab('login');
      setAdmnno(''); setName(''); setClassName(''); setSec(''); setRegGmail('');
    } catch (err) {
      setAuthMsg(`❌ ${err.response?.data?.error || 'Registration failed'}`);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setAuthMsg('');
    try {
      const res = await axios.post(`${API_URL}/api/student/send-otp`, { gmail: loginGmail });
      setOtpSent(true);
      setAuthMsg(`✅ ${res.data.message}`);
    } catch (err) {
      setAuthMsg(`❌ ${err.response?.data?.error || 'Failed to send OTP'}`);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setAuthMsg('');
    try {
      const res = await axios.post(`${API_URL}/api/student/verify-otp`, { gmail: loginGmail, otp });
      localStorage.setItem('studentToken', res.data.token);
      localStorage.setItem('studentData', JSON.stringify(res.data.student));
      setStudentToken(res.data.token);
      setStudent(res.data.student);
      setOtp(''); setOtpSent(false);
    } catch (err) {
      setAuthMsg(`❌ ${err.response?.data?.error || 'Invalid OTP'}`);
    }
  };

  const logoutStudent = () => {
    localStorage.removeItem('studentToken');
    localStorage.removeItem('studentData');
    setStudentToken('');
    setStudent(null);
    setMyComplaints([]);
    setSelectedIssueId('');
  };

  const handleSubmitComplaint = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('isAnonymous', isAnonymous);
    formData.append('category', category);
    formData.append('subject', subject);
    formData.append('description', description);
    if (proof) formData.append('proof', proof);

    try {
      const res = await axios.post(`${API_URL}/api/complaints`, formData, {
        headers: { Authorization: `Bearer ${studentToken}` }
      });
      setSubmitMsg('✅ Complaint submitted!');
      setSubject(''); setDescription(''); setProof(null);
      if (res.data.id) setSelectedIssueId(res.data.id);
      await fetchMyComplaints();
      setDashTab('my');
    } catch {
      setSubmitMsg('❌ Failed to submit complaint.');
    }
  };

  const selectedComplaint = myComplaints.find((c) => c._id === selectedIssueId) || null;

  const handleSendChat = async (e) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || !selectedComplaint) return;

    setChatInput('');
    setChatLoading(true);
    try {
      const res = await axios.post(
        `${API_URL}/api/complaints/${selectedComplaint._id}/chat`,
        { message: text },
        { headers: { Authorization: `Bearer ${studentToken}` } }
      );
      setMyComplaints((prev) =>
        prev.map((c) => (c._id === selectedComplaint._id ? { ...c, messages: res.data.messages } : c))
      );
    } catch {
      alert('Failed to send message.');
    } finally {
      setChatLoading(false);
    }
  };

  // --- ADMIN HANDLERS ---
  const handleAdminLogin = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post(`${API_URL}/api/admin/login`, {
        email: adminEmail,
        password: adminPassword
      });
      localStorage.setItem('adminToken', res.data.token);
      setAdminToken(res.data.token);
      fetchAllComplaints(res.data.token);
    } catch {
      alert('Wrong email or password!');
    }
  };

  const updateComplaint = async (id, payload) => {
    await axios.patch(`${API_URL}/api/complaints/${id}`, payload, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    fetchAllComplaints();
  };

  // ===================== ADMIN PORTAL (/admin) =====================
  if (isAdminRoute) {
    return (
      <div className="container">
        <header>
          <h1>🛡️ SafeVoice Admin</h1>
          <p>Restricted Management Portal</p>
          {adminToken && (
            <button onClick={() => { localStorage.removeItem('adminToken'); setAdminToken(''); }}>
              Logout
            </button>
          )}
        </header>

        {!adminToken ? (
          <form className="card" onSubmit={handleAdminLogin}>
            <h2>Admin Login</h2>
            <input
              type="email"
              placeholder="Admin Email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              required
            />
            <input
              type="password"
              placeholder="Enter Admin Password"
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              required
            />
            <button type="submit" className="submit-btn">Login</button>
          </form>
        ) : (
          <div className="admin-list">
            <h2>All Complaints ({allComplaints.length})</h2>
            {allComplaints.map((c) => (
              <div key={c._id} className="card">
                <div className="top-bar">
                  <span className={`badge ${c.category.toLowerCase()}`}>{c.category}</span>
                  <span className="identity">
                    {c.isAnonymous ? '🕵️ Anonymous' : `👤 ${c.studentName} | ${c.rollNumber}`}
                  </span>
                  <select
                    className="status-select"
                    value={c.status}
                    onChange={(e) => updateComplaint(c._id, { status: e.target.value })}
                  >
                    <option>Pending</option>
                    <option>In Review</option>
                    <option>Resolved</option>
                  </select>
                </div>
                <h3>{c.subject}</h3>
                <p>{c.description}</p>
                {c.proofPath && (
                  <a href={`${API_URL}${c.proofPath}`} target="_blank" rel="noreferrer" className="proof-link">
                    📎 View Uploaded Proof
                  </a>
                )}
                <div className="row" style={{ marginTop: 8 }}>
                  <input
                    type="text"
                    placeholder="Write resolution / update for student..."
                    value={resDrafts[c._id] || ''}
                    onChange={(e) => setResDrafts({ ...resDrafts, [c._id]: e.target.value })}
                  />
                  <button
                    className="submit-btn"
                    style={{ whiteSpace: 'nowrap' }}
                    onClick={() => updateComplaint(c._id, { resolution: resDrafts[c._id] })}
                  >
                    Save Reply
                  </button>
                </div>
                <small className="date">{new Date(c.createdAt).toLocaleString()}</small>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ===================== STUDENT LOGIN / REGISTER =====================
  if (!studentToken || !student) {
    return (
      <div className="container">
        <header>
          <h1>🛡️ SafeVoice</h1>
          <p>Confidential Student Grievance Portal</p>
          <div className="nav-buttons">
            <button className={authTab === 'login' ? 'active' : ''} onClick={() => { setAuthTab('login'); setAuthMsg(''); }}>
              Login with OTP
            </button>
            <button className={authTab === 'register' ? 'active' : ''} onClick={() => { setAuthTab('register'); setAuthMsg(''); }}>
              Create Account
            </button>
          </div>
        </header>

        {authTab === 'register' ? (
          <form className="card" onSubmit={handleRegister}>
            <h2>Create Student Account</h2>
            {authMsg && <div className="alert">{authMsg}</div>}
            <input type="text" placeholder="Admission Number (Admn No)" value={admnno} onChange={(e) => setAdmnno(e.target.value)} required />
            <input type="text" placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
            <div className="row">
              <input type="text" placeholder="Class (e.g. 10)" value={className} onChange={(e) => setClassName(e.target.value)} required />
              <input type="text" placeholder="Section (e.g. A)" value={sec} onChange={(e) => setSec(e.target.value)} required />
            </div>
            <input type="email" placeholder="Gmail Address" value={regGmail} onChange={(e) => setRegGmail(e.target.value)} required />
            <button type="submit" className="submit-btn">Create Account</button>
          </form>
        ) : (
          <div className="card">
            <h2>Login via Gmail OTP</h2>
            {authMsg && <div className="alert">{authMsg}</div>}
            {!otpSent ? (
              <form onSubmit={handleSendOtp} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <input type="email" placeholder="Enter Registered Gmail" value={loginGmail} onChange={(e) => setLoginGmail(e.target.value)} required />
                <button type="submit" className="submit-btn">Send OTP</button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <input type="text" placeholder="Enter 6-digit OTP" value={otp} onChange={(e) => setOtp(e.target.value)} required />
                <button type="submit" className="submit-btn">Verify & Login</button>
                <button type="button" onClick={() => setOtpSent(false)}>Change Gmail</button>
              </form>
            )}
          </div>
        )}
      </div>
    );
  }

  // ===================== STUDENT DASHBOARD =====================
  return (
    <div className="container">
      <header>
        <h1>🛡️ SafeVoice</h1>
        <p>Welcome, <strong>{student.name}</strong> ({student.admnno} • Class {student.className}-{student.sec})</p>
        <div className="nav-buttons">
          <button className={dashTab === 'my' ? 'active' : ''} onClick={() => setDashTab('my')}>
            My Complaints ({myComplaints.length})
          </button>
          <button className={dashTab === 'new' ? 'active' : ''} onClick={() => setDashTab('new')}>
            + New Complaint
          </button>
          <button className={dashTab === 'chat' ? 'active' : ''} onClick={() => setDashTab('chat')}>
            Ask Assistant
          </button>
          <button onClick={logoutStudent}>Logout</button>
        </div>
      </header>

      {dashTab === 'my' && (
        <div className="admin-list">
          {myComplaints.length === 0 ? (
            <div className="card"><p>You haven't submitted any complaints yet.</p></div>
          ) : myComplaints.map((c) => (
            <div key={c._id} className="card">
              <div className="top-bar">
                <span className={`badge ${c.category.toLowerCase()}`}>{c.category}</span>
                <span className="identity">{c.isAnonymous ? '🕵️ Submitted Anonymously' : '👤 Identity Shared'}</span>
                <span className="badge general">{c.status}</span>
              </div>
              <h3>{c.subject}</h3>
              <p>{c.description}</p>
              {c.resolution && (
                <div className="alert">
                  <strong>Admin Resolution / Update:</strong> {c.resolution}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedIssueId(c._id);
                  setDashTab('chat');
                }}
              >
                💬 Discuss This Issue
              </button>
              <small className="date">Submitted: {new Date(c.createdAt).toLocaleString()}</small>
            </div>
          ))}
        </div>
      )}

      {dashTab === 'new' && (
        <form className="card" onSubmit={handleSubmitComplaint}>
          <h2>Submit New Complaint</h2>
          {submitMsg && <div className="alert">{submitMsg}</div>}
          <label className="checkbox-label">
            <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />
            <strong>Hide my identity from Admin (Stay Anonymous)</strong>
          </label>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="Personal">Personal Problem</option>
            <option value="General">General Campus Issue</option>
          </select>
          <input type="text" placeholder="Subject / Title" value={subject} onChange={(e) => setSubject(e.target.value)} required />
          <textarea rows="4" placeholder="Describe the issue in detail..." value={description} onChange={(e) => setDescription(e.target.value)} required />
          <div className="file-upload">
            <label>Upload Proof (Image / PDF - Optional):</label>
            <input type="file" accept="image/*,.pdf" onChange={(e) => setProof(e.target.files[0])} />
          </div>
          <button type="submit" className="submit-btn">Submit Report</button>
        </form>
      )}

      {dashTab === 'chat' && (
        <div className="card chat-card">
          <h2>Issue Discussion Assistant</h2>

          {myComplaints.length === 0 ? (
            <p>You have no submitted complaints yet. Create one under "+ New Complaint" first.</p>
          ) : (
            <>
              <div className="issue-picker">
                {myComplaints.map((c) => (
                  <button
                    key={c._id}
                    type="button"
                    className={`issue-chip ${c._id === selectedIssueId ? 'active' : ''}`}
                    onClick={() => setSelectedIssueId(c._id)}
                  >
                    <span>{c.subject}</span>
                    <small>{c.status}</small>
                  </button>
                ))}
              </div>

              {selectedComplaint && (
                <>
                  <div className="alert">
                    <strong>Discussing:</strong> {selectedComplaint.subject} ({selectedComplaint.category} • {selectedComplaint.status})
                    {selectedComplaint.resolution && (
                      <div><strong>Resolution:</strong> {selectedComplaint.resolution}</div>
                    )}
                  </div>

                  <div className="chat-window">
                    {(selectedComplaint.messages || []).length === 0 ? (
                      <div className="chat-bubble assistant">
                        <p>Start discussing this issue. I will share anonymized resolutions from similar past cases.</p>
                      </div>
                    ) : (
                      selectedComplaint.messages.map((m, idx) => (
                        <div key={idx} className={`chat-bubble ${m.sender}`}>
                          <p>{m.text}</p>
                          {m.matches && m.matches.length > 0 && (
                            <div className="chat-matches">
                              {m.matches.map((match, i) => (
                                <div key={i} className="chat-match-item">
                                  <span className={`badge ${match.category.toLowerCase()}`}>{match.category}</span>
                                  <strong>{match.subject}</strong>
                                  <p>{match.resolution}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                    {chatLoading && (
                      <div className="chat-bubble assistant">
                        <p>Checking similar resolved cases...</p>
                      </div>
                    )}
                  </div>

                  <form className="row" onSubmit={handleSendChat}>
                    <input
                      type="text"
                      placeholder={`Discuss "${selectedComplaint.subject}"...`}
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      required
                    />
                    <button type="submit" className="submit-btn" style={{ whiteSpace: 'nowrap' }}>
                      Send
                    </button>
                  </form>
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
