const SensorData = require('../models/SensorDataModel');
const User = require('../models/UserModel');
const emailService = require('../services/emailService');

const PUMP_WATTAGE = 50; 

const generateAndSendWeeklyReport = async () => {
    console.log("Đang tạo báo cáo tuần");
    
    try {
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(endDate.getDate() - 7);

        const stats = await SensorData.aggregate([
            {
                $match: {
                    createdAt: { $gte: startDate, $lte: endDate }
                }
            },
            {
                $group: {
                    _id: null,
                    avgTemp: { $avg: "$temperature" },
                    avgHum: { $avg: "$humidity" },
                    avgSoil: { $avg: "$soilMoisture" },
                    
                    maxTemp: { $max: "$temperature" },
                    maxHum: { $max: "$humidity" },
                    maxSoil: { $max: "$soilMoisture" },

                    minTemp: { $min: "$temperature" },
                    minHum: { $min: "$humidity" },
                    minSoil: { $min: "$soilMoisture" },

                    // pumpRuntime la bo dem tich luy cua ESP32; chi cong delta
                    // giua cac snapshot de khong dem trung hang tram lan.
                    totalRuntimeSeconds: { $sum: "$pumpRuntimeDelta" }
                }
            }
        ]);

        if (stats.length === 0) return; 

        const data = stats[0];
        const reportData = {
            startDate: startDate.toLocaleDateString('vi-VN'),
            endDate: endDate.toLocaleDateString('vi-VN'),
            
            avgTemp: data.avgTemp, maxTemp: data.maxTemp, minTemp: data.minTemp,
            avgHum: data.avgHum, maxHum: data.maxHum, minHum: data.minHum,
            avgSoil: data.avgSoil, maxSoil: data.maxSoil, minSoil: data.minSoil,
            
            totalPumpMinutes: Math.floor(data.totalRuntimeSeconds / 60),
            totalConsumption: (data.totalRuntimeSeconds / 3600) * PUMP_WATTAGE
        };

        const users = await User.find({});
        if (users.length > 0) {
            const sendPromises = users.map(user => {
                if (user.email) {
                    return emailService.sendWeeklyReport(user.email, reportData)
                        .then(() => console.log(`   - Đã gửi tới: ${user.email}`))
                        .catch(err => console.error(`   - Lỗi gửi tới ${user.email}:`, err.message));
                }
            });

            await Promise.all(sendPromises);
            console.log("Đã gửi báo cáo tuần");
        } else {
            console.log("Không tìm thấy người dùng hệ thống.");
        }

    } catch (error) {
        console.error("Lỗi báo cáo tuần:", error);
    }
};

module.exports = { generateAndSendWeeklyReport };
