const predictService = require('../services/predictService');
const SensorData = require('../models/SensorDataModel');

exports.getTomorrowForecast = async (req, res) => {
    try {
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(today.getDate() + 1);
        
        const latestSensor = await SensorData.findOne().sort({ createdAt: -1 });
        
        const currentReadings = latestSensor ? {
            temp: latestSensor.temperature,
            hum: latestSensor.humidity
        } : null;

        console.log("Current Readings:", currentReadings);

        const forecast = await predictService.predict24Hours(tomorrow, currentReadings);

        return res.status(200).json({
            date: tomorrow.toISOString().split('T')[0], // YYYY-MM-DD
            forecast: forecast,
            message: "Dự báo bằng mô hình Ridge huấn luyện từ dữ liệu thời tiết theo giờ của TP.HCM."
        });

    } catch (error) {
        console.error("Prediction Error:", error);
        return res.status(500).json({ 
            message: "Lỗi Server khi dự báo", 
            error: error.message 
        });
    }
};

exports.receiveSensorData = async (req, res) => {
    try {
        const { temperature, humidity} = req.body;

        if (temperature === undefined || humidity === undefined) {
            return res.status(400).json({ message: "Thiếu dữ liệu cảm biến" });
        }

        const savedData = await predictService.updateModelWithRealData({
            temperature,
            humidity,
        });

        return res.status(201).json({
            message: "Đã cập nhật dữ liệu và mô hình thành công",
            data: savedData
        });

    } catch (error) {
        return res.status(500).json({ message: "Lỗi lưu dữ liệu", error: error.message });
    }
};
