const { sendCommand, waitForCommandAck } = require('../services/mqttService');

exports.controlDevice = async (req, res) => {
  const { device, status } = req.body;

  try {
    const command = await sendCommand(device, status, 'web');
    const ack = await waitForCommandAck(command.commandId, 5000);

    if (!ack) {
      return res.status(202).json({
        message: 'Lệnh đã lên MQTT nhưng ESP32 chưa xác nhận',
        commandId: command.commandId,
        acknowledged: false,
      });
    }

    if (!ack.accepted) {
      return res.status(409).json({
        message: 'ESP32 từ chối lệnh để bảo vệ hệ thống',
        commandId: command.commandId,
        acknowledged: true,
        ...ack,
      });
    }

    return res.status(200).json({
      message: 'ESP32 đã nhận và thực thi lệnh',
      acknowledged: true,
      ...ack,
    });
  } catch (err) {
    if (err instanceof TypeError) {
      return res.status(400).json({ message: err.message });
    }
    if (err.code === 'MQTT_OFFLINE') {
      return res.status(503).json({ message: err.message });
    }
    console.error('Lỗi khi gửi lệnh:', err.message);
    return res.status(500).json({ message: 'Lỗi khi gửi lệnh điều khiển' });
  }
};
