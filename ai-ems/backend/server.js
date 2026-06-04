const express = require('express');
const http = require('http');
const mongoose = require('mongoose');
const cors = require('cors');
const { Server } = require('socket.io');
const tls = require('tls');

require('dotenv').config();

const { DATABASE_UNAVAILABLE_MESSAGE, isDatabaseConnectionError } = require('./utils/mongoErrors');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const examRoutes = require('./routes/examRoutes');
const submissionRoutes = require('./routes/submissionRoutes');
const proctoringRoutes = require('./routes/proctoringRoutes');
const reportRoutes = require('./routes/reportRoutes');
const logRoutes = require('./routes/logRoutes');
const { setAdminNotifierIo } = require('./utils/adminNotifier');

const app = express();
const server = http.createServer(app);
tls.DEFAULT_MIN_VERSION = 'TLSv1.2';

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${process.env.PORT || 5000} is already in use. Stop the existing backend process before starting another one.`);
    process.exit(1);
  }

  console.error('Server listen error:', error);
  process.exit(1);
});

const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    methods: ['GET', 'POST'],
  },
});

setAdminNotifierIo(io);

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000' }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/api', (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: DATABASE_UNAVAILABLE_MESSAGE });
  }

  return next();
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/proctoring', proctoringRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/logs', logRoutes);

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    database: {
      state: mongoose.STATES[mongoose.connection.readyState] || 'unknown',
      host: mongoose.connection.host || null,
      name: mongoose.connection.name || null,
    },
    timestamp: new Date().toISOString(),
    service: 'Kora Backend',
  });
});

app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found.` });
});

app.use((err, req, res, next) => {
  if (isDatabaseConnectionError(err)) {
    console.error('Unhandled database error:', err.message);
    return res.status(503).json({ error: DATABASE_UNAVAILABLE_MESSAGE });
  }

  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'An unexpected server error occurred.' });
});

require('./sockets/proctoringSocket')(io);

const seedAdmin = async () => {
  const User = require('./models/User');
  const existing = await User.findOne({ role: 'admin' });

  if (!existing) {
    const admin = new User({
      name: 'System Administrator',
      email: 'admin@ai-ems.com',
      passwordHash: 'Admin@1234',
      role: 'admin',
      status: 'active',
    });
    await admin.save();
    console.log('Default admin account created: admin@ai-ems.com / Admin@1234');
  }
};

const mongoOptions = {
  maxPoolSize: Number(process.env.MONGODB_MAX_POOL_SIZE || 5),
  minPoolSize: 0,
  serverSelectionTimeoutMS: Number(process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS || 10000),
  socketTimeoutMS: Number(process.env.MONGODB_SOCKET_TIMEOUT_MS || 45000),
  heartbeatFrequencyMS: Number(process.env.MONGODB_HEARTBEAT_MS || 10000),
  tls: true,
  family: 4,
};

const mongoRetryDelayMs = Number(process.env.MONGODB_RETRY_DELAY_MS || 10000);
let serverStarted = false;
let connectingToMongo = false;
let lastMongoErrorLogAt = 0;

const logMongoError = (label, error) => {
  const now = Date.now();
  if (now - lastMongoErrorLogAt < 30000) return;

  lastMongoErrorLogAt = now;
  const message = isDatabaseConnectionError(error) ? error.message : error;
  console.error(`${label}:`, message);
};

const startServer = () => {
  if (serverStarted) return;

  serverStarted = true;
  server.listen(process.env.PORT || 5000, () => {
    console.log(`Kora backend running on port ${process.env.PORT || 5000}`);
  });
};

const connectMongo = async () => {
  if (connectingToMongo || mongoose.connection.readyState === 1) return;
  connectingToMongo = true;

  try {
    await mongoose.connect(process.env.MONGODB_URI, mongoOptions);
    console.log('Connected to MongoDB Atlas');
    await seedAdmin();
  } catch (error) {
    logMongoError('MongoDB connection failed', error);
    setTimeout(connectMongo, mongoRetryDelayMs);
  } finally {
    connectingToMongo = false;
  }
};

mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected. Mongoose will keep retrying in the background.');
  setTimeout(connectMongo, mongoRetryDelayMs);
});

mongoose.connection.on('reconnected', () => {
  console.log('MongoDB reconnected');
});

mongoose.connection.on('error', (error) => {
  logMongoError('MongoDB connection error', error);
});

startServer();
connectMongo();
