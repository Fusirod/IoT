const express = require('express');
const router = express.Router();
const predictController = require('../controllers/predictController');
const verifyToken = require('../middlewares/authMiddleware');

router.get('/tomorrow', verifyToken, predictController.getTomorrowForecast);

router.post('/sensor-data', verifyToken, predictController.receiveSensorData);

module.exports = router;
