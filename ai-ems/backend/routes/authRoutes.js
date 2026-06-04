const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { isDatabaseConnectionError, logRouteError, sendDatabaseError } = require('../utils/mongoErrors');
const { sendAdminNotification } = require('../utils/adminNotifier');

const router = express.Router();

const serializeUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
  department: user.department,
  studentId: user.studentId,
  programme: user.programme,
  status: user.status,
  createdAt: user.createdAt,
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  try {
    const user = await User.findOne({ email: email.toLowerCase().trim() })
      .select('name email role department studentId programme status createdAt passwordHash');

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({ error: 'Your account has been suspended. Contact the administrator.' });
    }

    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = jwt.sign(
      {
        userId: user._id,
        role: user.role,
        name: user.name,
        email: user.email,
      },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    sendAdminNotification({
      type: 'user-login',
      title: 'User logged in',
      message: `${user.name} (${user.role}) logged in.`,
      userId: user._id.toString(),
      userName: user.name,
      role: user.role,
      timestamp: new Date().toISOString(),
    });

    return res.status(200).json({
      token,
      user: serializeUser(user),
    });
  } catch (error) {
    logRouteError('Login error', error);
    if (isDatabaseConnectionError(error)) return sendDatabaseError(res);

    return res.status(500).json({ error: 'Server error during login.' });
  }
});

router.post('/change-password', protect, async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Both current and new password are required.' });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }

  try {
    const user = await User.findById(req.user.userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const isMatch = await user.comparePassword(currentPassword);

    if (!isMatch) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    user.passwordHash = newPassword;
    await user.save();

    return res.status(200).json({ message: 'Password updated successfully.' });
  } catch (error) {
    logRouteError('Change password error', error);
    if (isDatabaseConnectionError(error)) return sendDatabaseError(res);

    return res.status(500).json({ error: 'Server error during password change.' });
  }
});

router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-passwordHash');

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    return res.status(200).json({ user: serializeUser(user) });
  } catch (error) {
    logRouteError('Get me error', error);
    if (isDatabaseConnectionError(error)) return sendDatabaseError(res);

    return res.status(500).json({ error: 'Server error.' });
  }
});

module.exports = router;
