const express = require('express');
const router = express.Router();
const { protect, allowRoles } = require('../middleware/auth');
const Log = require('../models/Log');

router.get('/', protect, allowRoles('admin'), async (req, res) => {
  try {
    const logs = await Log.find({})
      .sort({ timestamp: -1 })
      .limit(1000)
      .lean();

    return res.status(200).json({ logs });
  } catch (error) {
    console.error('Fetch logs error:', error);
    return res.status(500).json({ error: 'Server error fetching logs.' });
  }
});

module.exports = router;
