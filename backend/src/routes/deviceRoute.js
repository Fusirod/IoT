const router = require('express').Router();
const deviceController = require('../controllers/deviceController');
const verifyToken = require('../middlewares/authMiddleware');

router.post('/control', verifyToken, deviceController.controlDevice);

module.exports = router;
