// backend/src/app.js
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { connectMQTT } = require('./services/mqttService');
const sensorRoutes = require('./routes/sensorRoute');
const userRoutes = require('./routes/UserRoute')
const deviceRoutes = require('./routes/deviceRoute');
const startAutoMail = require('./utils/autoMail');
const chatRoutes = require('./routes/chatRoute');
const predictRoutes = require('./routes/predictRoute');
const actionRoutes = require('./routes/actionRoute');

const app = express();

const allowedOrigins = (process.env.FRONTEND_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin không được CORS cho phép'));
  },
}));
app.use(express.json({ limit: '32kb' }));

connectDB();
const mqttClient = connectMQTT();

app.use('/api/chat', chatRoutes);
app.use('/api/sensors', sensorRoutes);
app.use('/api/user', userRoutes);
app.use('/api/devices', deviceRoutes);
app.use('/api/predict', predictRoutes);
app.use('/api/actions', actionRoutes);
app.get('/api/health', (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 5005;
const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  startAutoMail();
});

const gracefulShutdown = async (signal) => {
  console.log(`\n[${signal}] Đang tắt server sạch sẽ...`);

  if (server) {
    server.close(() => {
      console.log('HTTP Server đã đóng.');
    });
  }

  if (mqttClient && mqttClient.connected) {
    mqttClient.end(true, () => {
      console.log('MQTT đã ngắt kết nối.');
    });
  }

  try {
    await mongoose.connection.close();
    console.log('MongoDB đã đóng kết nối.');
  } catch (err) {
    console.error('Lỗi đóng MongoDB:', err);
  }
  
  if (signal === 'SIGUSR2') {
    process.kill(process.pid, 'SIGUSR2');
  } else {
    process.exit(0);
  }
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));   
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.once('SIGUSR2', () => gracefulShutdown('SIGUSR2'));

module.exports = app;
