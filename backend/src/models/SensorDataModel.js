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
  dhtSensorValid: {
    type: Boolean,
    default: true,
  },
  soilMoisture: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  soilRaw: {
    type: Number,
    default: 0,
    min: 0,
    max: 4095,
  },
  soilSensorValid: {
    type: Boolean,
    default: true,
  },
  waterDistance: {
    type: Number,
    default: 0,
    min: 0,
  },
  waterLevel: {
    type: Number,
    default: 0,
    min: 0,
  },
  waterPercent: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  waterSensorValid: {
    type: Boolean,
    default: false,
  },
  lowWater: {
    type: Boolean,
    default: true,
  },
  lightLevel: {
    type: Number,
    default: 0,
  },
  lightPercent: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  ledState: {
    type: Boolean,
    default: false,
  },
  pumpState: {
    type: Boolean,
    default: false,
  },
  pumpRuntime: {
    type: Number,
    default: 0,
    min: 0,
  },
  pumpRuntimeDelta: {
    type: Number,
    default: 0,
    min: 0,
  },
  autoMode: {
    type: Boolean,
    default: true,
  },
  commandId: {
    type: String,
    default: '',
  },
  commandAccepted: {
    type: Boolean,
    default: null,
  },
  commandReason: {
    type: String,
    default: '',
  }
}, {
  timestamps: true
});

SensorDataSchema.index({ createdAt: 1 }, { expireAfterSeconds: 2592000 });

module.exports = mongoose.model('SensorData', SensorDataSchema);
