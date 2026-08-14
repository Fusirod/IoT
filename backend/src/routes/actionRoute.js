const router = require('express').Router();
const actionController = require('../controllers/actionController');
const verifyToken = require('../middlewares/authMiddleware');

router.get('/history', verifyToken, actionController.getHistory);

module.exports = router;
