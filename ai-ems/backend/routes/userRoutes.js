const express = require('express');
const User = require('../models/User');
const { protect, allowRoles } = require('../middleware/auth');

const router = express.Router();

const serializeUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
  studentId: user.studentId,
  department: user.department,
  level: user.level ?? null,
  programme: user.programme,
  status: user.status,
  createdAt: user.createdAt,
});

router.get('/stats', protect, allowRoles('admin'), async (req, res) => {
  try {
    const [totalAdmins, totalTeachers, totalStudents, suspendedUsers] = await Promise.all([
      User.countDocuments({ role: 'admin' }),
      User.countDocuments({ role: 'teacher' }),
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ status: 'suspended' }),
    ]);

    return res.status(200).json({
      stats: {
        totalAdmins,
        totalTeachers,
        totalStudents,
        suspendedUsers,
        totalUsers: totalAdmins + totalTeachers + totalStudents,
      },
    });
  } catch (error) {
    console.error('Stats error:', error);
    return res.status(500).json({ error: 'Server error fetching stats.' });
  }
});

router.get('/', protect, allowRoles('admin', 'teacher'), async (req, res) => {
  try {
    if (req.user.role === 'teacher' && req.query.role !== 'student') {
      return res.status(403).json({ error: 'Teachers can only list student accounts.' });
    }

    const filter = {};

    if (req.query.role) {
      filter.role = req.query.role;
    }

    if (req.query.status) {
      filter.status = req.query.status;
    }

    if (req.query.search) {
      filter.$or = [
        { name: { $regex: req.query.search, $options: 'i' } },
        { email: { $regex: req.query.search, $options: 'i' } },
        { studentId: { $regex: req.query.search, $options: 'i' } },
      ];
    }

    const users = await User.find(filter)
      .select('name email role studentId department programme status createdAt')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      users: users.map(serializeUser),
      count: users.length,
    });
  } catch (error) {
    console.error('Get users error:', error);
    return res.status(500).json({ error: 'Server error fetching users.' });
  }
});

router.post('/', protect, allowRoles('admin'), async (req, res) => {
  const { name, email, role, password, studentId, department, programme, level } = req.body;

  if (!name || !email || !role || !password) {
    return res.status(400).json({ error: 'Name, email, role, and password are required.' });
  }

  if (!['teacher', 'student'].includes(role)) {
    return res.status(400).json({ error: 'Admin can only create teacher or student accounts.' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  try {
    const existingUser = await User.findOne({ email: email.toLowerCase() });

    if (existingUser) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const newUser = new User({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash: password,
      role,
      studentId: studentId || null,
      department: department || null,
      level: level ? Number(level) : null,
      programme: programme || null,
      status: 'active',
    });

    await newUser.save();

    return res.status(201).json({
      message: `${role.charAt(0).toUpperCase() + role.slice(1)} account created successfully.`,
      user: serializeUser(newUser),
    });
  } catch (error) {
    console.error('Create user error:', error);
    return res.status(500).json({ error: 'Server error creating user.' });
  }
});

router.put('/:id', protect, allowRoles('admin'), async (req, res) => {
  const { name, department, level, programme, status } = req.body;

  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if (name) user.name = name.trim();
    if (department !== undefined) user.department = department;
    if (level !== undefined) user.level = level ? Number(level) : null;
    if (programme !== undefined) user.programme = programme;
    if (status && ['active', 'suspended'].includes(status)) user.status = status;

    await user.save();

    return res.status(200).json({
      message: 'User updated successfully.',
      user: serializeUser(user),
    });
  } catch (error) {
    console.error('Update user error:', error);
    return res.status(500).json({ error: 'Server error updating user.' });
  }
});

router.delete('/:id', protect, allowRoles('admin'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if (user._id.toString() === req.user.userId) {
      return res.status(400).json({ error: 'You cannot delete your own account.' });
    }

    await User.findByIdAndDelete(req.params.id);

    return res.status(200).json({ message: 'User account deleted successfully.' });
  } catch (error) {
    console.error('Delete user error:', error);
    return res.status(500).json({ error: 'Server error deleting user.' });
  }
});

router.post('/:id/reset-password', protect, allowRoles('admin'), async (req, res) => {
  const { newPassword } = req.body;

  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }

  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    user.passwordHash = newPassword;
    await user.save();

    return res.status(200).json({ message: 'Password reset successfully.' });
  } catch (error) {
    console.error('Reset password error:', error);
    return res.status(500).json({ error: 'Server error resetting password.' });
  }
});

module.exports = router;
