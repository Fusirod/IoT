const PushSafer = require('pushsafer-notifications');
require('dotenv').config();

const push = new PushSafer({
    key: process.env.PUSH_SAFER,
    // Thu vien o debug mode in ca API key ra stdout.
    debug: false
});

const isDeliveredResponse = (result) => {
    const responseText = typeof result === 'string' ? result : JSON.stringify(result);
    return result?.status === 1 || responseText.includes('"status":1');
};

const sendNotification = (title, message, icon = 1, sound = 1) => {
    if (!process.env.PUSH_SAFER) {
        return Promise.reject(new Error('PUSH_SAFER chưa được cấu hình'));
    }

    const msg = {
        k: process.env.PUSH_SAFER,
        m: message,
        t: title,
        s: sound,
        v: 3,
        i: icon,
        c: '#FF0000',
        d: 'a',
    };

    return new Promise((resolve, reject) => {
        push.send(msg, (err, result) => {
            if (err) {
                console.error("Lỗi gửi Pushsafer:", err);
                reject(err);
            } else {
                if (!isDeliveredResponse(result)) {
                    reject(new Error('Pushsafer không xác nhận message transmitted'));
                    return;
                }
                console.log("Đã gửi thông báo Pushsafer thành công");
                resolve({ delivered: true });
            }
        })
    })
};

module.exports = { sendNotification, _test: { isDeliveredResponse } };
