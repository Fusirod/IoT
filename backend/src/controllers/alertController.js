const pushsaferService = require('../services/pushsaferService'); 

const THRESHOLDS = {
    TEMP_LOW: 15,
    TEMP_HIGH: 35,

    HUM_LOW: 40,
    HUM_HIGH: 80,

    SOIL_LOW: 20,     
    SOIL_HIGH: 85,      

    WATER_LOW: 10       
};

const COOLDOWN_TIME = 5 * 60 * 1000;

let lastSent = {
    temp: 0,
    hum: 0,
    soil: 0,
    water: 0
};

const checkAndSendAlert = async (sensorData) => {
    try {
        const now = Date.now();

        if (sensorData.temp < THRESHOLDS.TEMP_LOW || sensorData.temp > THRESHOLDS.TEMP_HIGH) {
            if (now - lastSent.temp > COOLDOWN_TIME) {
                const isHigh = sensorData.temp > THRESHOLDS.TEMP_HIGH;
                const title = isHigh ? "CẢNH BÁO: QUÁ NÓNG" : "CẢNH BÁO: QUÁ LẠNH";
                const msg = isHigh 
                    ? `Nhiệt độ: ${sensorData.temp}°C. Cần làm mát` 
                    : `Nhiệt độ: ${sensorData.temp}°C. Cây có thể bị cóng`;

                console.log(`Cảnh báo nhiệt độ: ${sensorData.temp}`);
                await pushsaferService.sendNotification(title, msg, 84, 28);
                lastSent.temp = now;
            }
        }

        if (sensorData.hum < THRESHOLDS.HUM_LOW || sensorData.hum > THRESHOLDS.HUM_HIGH) {
            if (now - lastSent.hum > COOLDOWN_TIME) {
                const isHigh = sensorData.hum > THRESHOLDS.HUM_HIGH;
                const title = isHigh ? "ĐỘ ẨM KHÔNG KHÍ QUÁ CAO" : "ĐỘ ẨM KHÔNG KHÍ QUÁ THẤP";
                const msg = isHigh
                    ? `Độ ẩm không khí: ${sensorData.hum}%. Nguy cơ nấm mốc`
                    : `Độ ẩm không khí: ${sensorData.hum}%. Cần phun sương`;

                console.log(`Cảnh báo độ ẩm không khí: ${sensorData.hum}`);
                await pushsaferService.sendNotification(title, msg, 96, 1);
                lastSent.hum = now;
            }
        }

        if (sensorData.soil <= THRESHOLDS.SOIL_LOW || sensorData.soil >= THRESHOLDS.SOIL_HIGH) {
            if (now - lastSent.soil > COOLDOWN_TIME) {
                
                const isHigh = sensorData.soil >= THRESHOLDS.SOIL_HIGH;
                const title = isHigh ? "CẢNH BÁO: ĐẤT NGẬP ÚNG" : "CẢNH BÁO: ĐẤT QUÁ KHÔ";
                
                const icon = isHigh ? 8 : 2; 
                
                const msg = isHigh
                    ? `Độ ẩm đất: ${sensorData.soil}%. Hãy ngừng tưới/kiểm tra thoát nước`
                    : `Độ ẩm đất: ${sensorData.soil}%. Cây cần tưới nước`;

                console.log(`Cảnh báo độ ẩm đất: ${sensorData.soil}%`);
                await pushsaferService.sendNotification(title, msg, icon, 1);
                lastSent.soil = now;
            }
        }

        if (sensorData.waterPercent <= THRESHOLDS.WATER_LOW) {
            if (now - lastSent.water > COOLDOWN_TIME) {
                console.log("Cảnh báo bể nước: cạn nước");
                await pushsaferService.sendNotification(
                    "CẢNH BÁO: BỂ CẠN NƯỚC", 
                    `Mực nước còn ${sensorData.waterPercent}%`,
                    8, 
                    28 
                );
                lastSent.water = now;
            }
        }

    } catch (err) {
        console.error("Lỗi xử lý cảnh báo Pushsafer:", err);
    }
};

module.exports = { checkAndSendAlert };