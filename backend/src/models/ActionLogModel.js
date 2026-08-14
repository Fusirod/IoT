const mongoose = require('mongoose');

const ActionLogSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['command_sent', 'command_ack', 'state_change'],
    required: true,
  },
  device: {
    type: String,
    enum: ['pump', 'auto', 'led', 'system'],
    required: true,
  },
  value: {
    type: String,
    required: true,
  },
  source: {
    type: String,
    enum: ['web', 'esp32', 'automation', 'button', 'telemetry'],
    default: 'telemetry',
  },
  commandId: {
    type: String,
    default: '',
    index: true,
  },
  accepted: {
    type: Boolean,
    default: null,
  },
  reason: {
    type: String,
    default: '',
  },
}, {
  timestamps: true,
});

ActionLogSchema.index({ createdAt: -1 });
ActionLogSchema.index({ device: 1, createdAt: -1 });

module.exports = mongoose.model('ActionLog', ActionLogSchema);
