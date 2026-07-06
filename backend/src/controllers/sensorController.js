const SensorData = require('../models/SensorDataModel');

exports.getHistory = async (req, res) => {
  try {
    const data = await SensorData.find()
      .sort({ timestamp: -1 })
      .limit(1000); 
    res.json(data);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getLatest = async (req, res) => {
  try {
    const latestData = await SensorData.findOne().sort({ timestamp: -1 });

    if (!latestData)
      return res.status(200).json(null);

    res.status(200).json(latestData);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};