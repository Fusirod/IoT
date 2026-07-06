const router = require('express').Router();
const deviceController = require('../controllers/deviceController');

router.post('/control', deviceController.controlDevice);

module.exports = router;