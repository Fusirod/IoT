const SensorData = require('../models/SensorDataModel');
const ActionLog = require('../models/ActionLogModel');
const { getLatestSnapshot } = require('../services/mqttService');

const getLastPumpOffAt = async () => {
  const lastPumpOff = await ActionLog.findOne({
    device: 'pump',
    value: 'OFF',
    type: 'state_change',
  }).sort({ createdAt: -1 }).lean();
  return lastPumpOff?.createdAt || null;
};

exports.getHistory = async (req, res) => {
  try {
    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isFinite(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 10000) : 1000;
    const query = {};

    if (req.query.from || req.query.to) {
      query.createdAt = {};
      if (req.query.from) query.createdAt.$gte = new Date(req.query.from);
      if (req.query.to) query.createdAt.$lte = new Date(req.query.to);
    }

    const data = await SensorData.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    res.json(data);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getLatest = async (req, res) => {
  try {
    const liveData = getLatestSnapshot();
    const lastPumpOffAt = await getLastPumpOffAt();

    if (liveData) {
      return res.status(200).json({
        ...liveData,
        createdAt: liveData.receivedAt,
        lastPumpOffAt,
      });
    }

    const latestData = await SensorData.findOne().sort({ createdAt: -1 }).lean();
    if (!latestData) return res.status(200).json(null);

    return res.status(200).json({
      ...latestData,
      deviceOnline: false,
      lastPumpOffAt,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};
