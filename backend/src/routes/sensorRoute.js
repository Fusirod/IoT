const router = require('express').Router();
const sensorController = require('../controllers/sensorController');
const verifyToken = require('../middlewares/authMiddleware');

router.get('/history', verifyToken, sensorController.getHistory);
router.get('/latest', verifyToken, sensorController.getLatest);

module.exports = router;
