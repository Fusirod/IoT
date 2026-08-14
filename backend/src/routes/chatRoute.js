const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const verifyToken = require('../middlewares/authMiddleware');

router.post('/', verifyToken, chatController.handleChat);

module.exports = router; 
