const express = require('express');
const router = express.Router();
const predictController = require('../controllers/predictController');

router.get('/tomorrow', predictController.getTomorrowForecast);

router.post('/sensor-data', predictController.receiveSensorData);

module.exports = router;