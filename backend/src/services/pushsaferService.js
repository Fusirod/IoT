const PushSafer = require('pushsafer-notifications');
require('dotenv').config();

const push = new PushSafer({
    key: process.env.PUSH_SAFER,
    debug: true
});

const sendNotification = (title, message, icon = 1, sound = 1) => {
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
                console.log("Đã gửi thông báo Pushsafer:", result);
                resolve(result);
            }
        })
    })
};

module.exports = { sendNotification };