const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const verifyToken = require('../middlewares/authMiddleware');

router.post('/', verifyToken, chatController.handleChat);
router.get('/providers', verifyToken, chatController.getProviders);

module.exports = router;
