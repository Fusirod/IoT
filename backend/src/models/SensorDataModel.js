// backend/src/models/SensorData.model.js
const mongoose = require('mongoose');

const SensorDataSchema = new mongoose.Schema({
  temperature: {
    type: Number,
    required: true,
    min: -10,
    max: 60
  },
  humidity: {
    type: Number,
    required: true,
    min: 0,
    max: 100
  },
  soilMoisture: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  waterDistance: {
    type: Number,
    default: 0,
    min: 0,
  },
  lightLevel: {
    type: Number,
    default: 0,
  },
  pumpState: {
    type: Boolean,
    default: false,
  },
  pumpRuntime: {
    type: Number,
    default: 0,
    min: 0,
  }
}, {
  timestamps: true
});

SensorDataSchema.index({ createdAt: 1 }, { expireAfterSeconds: 2592000 });

module.exports = mongoose.model('SensorData', SensorDataSchema);