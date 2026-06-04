let ioInstance = null;
let LogModel = null;

function setAdminNotifierIo(io) {
  ioInstance = io;
}

async function persistAdminLog(notification) {
  if (!LogModel) {
    try {
      LogModel = require('../models/Log');
    } catch (err) {
      console.error('Unable to load Log model for admin notifier:', err.message);
      return;
    }
  }

  try {
    await LogModel.create({
      type: notification.type,
      title: notification.title,
      message: notification.message,
      userId: notification.userId || null,
      userName: notification.userName || null,
      role: notification.role || null,
      examId: notification.examId || null,
      examTitle: notification.examTitle || null,
      metadata: notification.metadata || {},
      timestamp: notification.timestamp ? new Date(notification.timestamp) : new Date(),
    });
  } catch (err) {
    console.error('Save admin log failed:', err.message);
  }
}

function sendAdminNotification(notification) {
  if (ioInstance) {
    ioInstance.to('admins').emit('admin-notification', notification);
  }
  persistAdminLog(notification);
}

module.exports = {
  setAdminNotifierIo,
  sendAdminNotification,
};
