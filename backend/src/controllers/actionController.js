const ActionLog = require("../models/ActionLogModel");

exports.getHistory = async (req, res) => {
  try {
    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isFinite(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 500) : 100;
    const actions = await ActionLog.find().sort({ createdAt: -1 }).limit(limit).lean();
    return res.status(200).json(actions);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};
