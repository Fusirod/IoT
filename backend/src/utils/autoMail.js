const cron = require('node-cron');
const reportController = require('../controllers/reportController');

const startCronJobs = () => {
    cron.schedule('0 8 * * 1', () => {
        console.log("Đến giờ gửi báo cáo tuần");
        reportController.generateAndSendWeeklyReport();
    }, {
        scheduled: true,
        timezone: "Asia/Ho_Chi_Minh"
    });

    console.log("Hệ thống báo cáo tự động đã bật (08:00 sáng Thứ 2)");
};

module.exports = startCronJobs;