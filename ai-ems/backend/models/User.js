const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const PASSWORD_HASH_ROUNDS = Number(process.env.PASSWORD_HASH_ROUNDS || 8);

const UserSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
  },
  passwordHash: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    enum: ['admin', 'teacher', 'student'],
    required: true,
  },
  studentId: {
    type: String,
    default: null,
  },
  department: {
    type: String,
    enum: ['SWE', 'CSN', 'MKT', 'LT', 'MIDWIFERY', 'NURSING', 'LAB TECHNOLOGY', null],
    default: null,
  },
  level: {
    type: Number,
    enum: [100, 200, 300, null],
    default: null,
  },
  programme: {
    type: String,
    default: null,
  },
  status: {
    type: String,
    enum: ['active', 'suspended'],
    default: 'active',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

UserSchema.pre('save', async function userPreSave(next) {
  if (!this.isModified('passwordHash')) return next();
  this.passwordHash = await bcrypt.hash(this.passwordHash, PASSWORD_HASH_ROUNDS);
  next();
});

UserSchema.methods.comparePassword = function comparePassword(plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

module.exports = mongoose.model('User', UserSchema);
