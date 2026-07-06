const { sendCommand } = require('../services/mqttService');

exports.controlDevice = async (req, res) => {
    const { device, status } = req.body;

    try {
        if (!device || !status) 
            return res.status(400).json({ message: "Thiếu thông tin device hoặc status" });

        sendCommand(device, status);
        console.log(`[API] Gửi lệnh: ${device} -> ${status}`);
        res.status(200).json({ message: 'Lệnh điều khiển máy bơm đã được gửi đi' });
    } catch (err) {
        res.status(500).json({ message: 'Lỗi khi gửi lệnh', err });
    }
}