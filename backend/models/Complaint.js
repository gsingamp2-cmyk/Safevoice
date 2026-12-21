const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  sender: { type: String, enum: ['student', 'assistant'], required: true },
  text: { type: String, required: true },
  matches: [
    {
      category: String,
      subject: String,
      resolution: String
    }
  ],
  createdAt: { type: Date, default: Date.now }
});

const complaintSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null },
  isAnonymous: { type: Boolean, default: true },
  studentName: { type: String, default: 'Anonymous' },
  rollNumber: { type: String, default: 'Hidden' },
  category: { type: String, enum: ['Personal', 'General'], required: true },
  subject: { type: String, required: true },
  description: { type: String, required: true },
  proofPath: { type: String, default: null },
  status: { type: String, enum: ['Pending', 'In Review', 'Resolved'], default: 'Pending' },
  resolution: { type: String, default: '' },
  messages: [messageSchema],
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Complaint', complaintSchema);
