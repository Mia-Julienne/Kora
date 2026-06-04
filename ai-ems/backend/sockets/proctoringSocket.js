const Submission = require('../models/Submission');
const { sendAdminNotification } = require('../utils/adminNotifier');

module.exports = function (io) {
  const teacherRooms = new Map();

  io.on('connection', (socket) => {
    console.log(`[Socket] Connected: ${socket.id}`);

    socket.on('join-exam-session', ({ submissionId, examId }) => {
      socket.join(`student:${submissionId}`);
      socket.join(`exam:${examId}`);
      console.log(`[Socket] Student joined exam:${examId} sub:${submissionId}`);
    });

    socket.on('join-teacher-room', ({ examId }) => {
      socket.join(`teacher-monitor:${examId}`);
      teacherRooms.set(socket.id, examId);
      console.log(`[Socket] Teacher monitoring exam:${examId}`);
    });

    socket.on('join-admin-room', () => {
      socket.join('admins');
      console.log(`[Socket] Admin client joined admin room: ${socket.id}`);
    });

    socket.on('user-logout', (data) => {
      sendAdminNotification({
        type: 'user-logout',
        title: 'User logged out',
        message: `${data.userName} (${data.role}) logged out.`,
        userId: data.userId || null,
        userName: data.userName,
        role: data.role,
        timestamp: new Date().toISOString(),
      });
    });

    socket.on('cheat-event', async (data) => {
      io.to(`teacher-monitor:${data.examId}`).emit('student-cheat-alert', {
        submissionId: data.submissionId,
        studentId: data.studentId,
        studentName: data.studentName,
        type: data.type,
        thumbnail: data.thumbnail || null,
        freezeApplied: data.freezeApplied,
        timestamp: new Date().toISOString(),
      });

      if (data.totalEvents >= 3) {
        io.to(`teacher-monitor:${data.examId}`).emit('student-escalation', {
          submissionId: data.submissionId,
          studentName: data.studentName,
          totalEvents: data.totalEvents,
          message: `${data.studentName} has triggered ${data.totalEvents} violations. Consider terminating their session.`,
        });
      }

      if (data.skipPersistence) return;

      try {
        const submission = await Submission.findById(data.submissionId);
        if (submission && submission.status === 'in_progress') {
          submission.cheatingEvents.push({
            type: data.type,
            thumbnail: data.thumbnail || null,
            freezeApplied: data.freezeApplied || false,
          });
          await submission.save();

          if (submission.cheatingEvents.length >= 3) {
            io.to(`teacher-monitor:${data.examId}`).emit('student-escalation', {
              submissionId: data.submissionId,
              studentName: data.studentName,
              totalEvents: submission.cheatingEvents.length,
              message: `${data.studentName} has triggered ${submission.cheatingEvents.length} violations. Consider terminating their session.`,
            });
          }
        }
      } catch (err) {
        console.error('[Socket] Failed to save cheat event:', err.message);
      }
    });

    socket.on('student-heartbeat', ({ submissionId, examId, studentName }) => {
      io.to(`teacher-monitor:${examId}`).emit('student-active', {
        submissionId,
        studentName,
        lastSeen: new Date().toISOString(),
      });
    });

    socket.on('force-freeze', async ({ submissionId, freezeDurationMins }) => {
      io.to(`student:${submissionId}`).emit('freeze-triggered', {
        forced: true,
        freezeDurationMins: freezeDurationMins || 15,
      });

      try {
        const submission = await Submission.findById(submissionId);
        if (submission) {
          submission.cheatingEvents.push({
            type: 'FORCE_FREEZE',
            freezeApplied: true,
          });
          await submission.save();
        }
      } catch (err) {
        console.error('[Socket] Force freeze log error:', err.message);
      }

      console.log(`[Socket] Teacher force-froze submission:${submissionId}`);
    });

    socket.on('terminate-exam', async ({ submissionId }) => {
      io.to(`student:${submissionId}`).emit('exam-terminated', {
        message: 'Your exam has been terminated by the proctor due to repeated violations.',
      });
      console.log(`[Socket] Teacher terminated submission:${submissionId}`);
    });

    socket.on('disconnect', () => {
      teacherRooms.delete(socket.id);
      console.log(`[Socket] Disconnected: ${socket.id}`);
    });
  });
};
