const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  admnno: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  className: { type: String, required: true },
  sec: { type: String, required: true },
  gmail: { type: String, required: true, unique: true, lowercase: true },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Student', studentSchema);
