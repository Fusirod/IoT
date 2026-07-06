const router = require('express').Router();
const sensorController = require('../controllers/sensorController');

router.get('/history', sensorController.getHistory);
router.get('/latest', sensorController.getLatest);

module.exports = router;