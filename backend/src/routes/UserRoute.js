const router = require('express').Router();
const userController = require('../controllers/userController');
const reportController = require('../controllers/reportController'); // để test chức năng gửi mail báo cáo tuần
const verifyToken = require('../middlewares/authMiddleware');

router.post('/register', userController.register);
router.post('/login', userController.login);

router.post('/forgot-password', userController.forgotPassword);
router.post('/reset-password', userController.resetPassword);

router.get('/test-report', verifyToken, async (req, res) => {
    try {
        await reportController.generateAndSendWeeklyReport();
        res.status(200).json({ message: "Đã kích hoạt gửi báo cáo" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/profile', verifyToken, userController.getProfile);

router.put('/change-password', verifyToken, userController.changePassword);

router.put('/update-profile', verifyToken, userController.updateProfile);


module.exports = router;
