const pushsaferService = require("../services/pushsaferService");
const emailService = require("../services/emailService");
const User = require("../models/UserModel");

const THRESHOLDS = {
  TEMP_LOW: 15,
  TEMP_HIGH: 35,
  HUM_LOW: 40,
  HUM_HIGH: 80,
  SOIL_LOW: 40,
  SOIL_HIGH: 85
};

const COOLDOWN_TIME = Number(process.env.ALERT_COOLDOWN_MS) || 5 * 60 * 1000;
const lastSent = { temp: 0, hum: 0, soil: 0, water: 0 };

const safelyRun = async (label, operations) => {
  const results = await Promise.allSettled(operations);
  results.forEach(result => {
    if (result.status === "rejected") {
      console.error(`Lỗi gửi cảnh báo ${label}:`, result.reason?.message || result.reason);
    }
  });
};

const checkAndSendAlert = async sensorData => {
  const now = Date.now();

  if (
    sensorData.dhtSensorValid !== false &&
    (sensorData.temperature < THRESHOLDS.TEMP_LOW || sensorData.temperature > THRESHOLDS.TEMP_HIGH) &&
    now - lastSent.temp > COOLDOWN_TIME
  ) {
    lastSent.temp = now;
    const isHigh = sensorData.temperature > THRESHOLDS.TEMP_HIGH;
    await safelyRun("nhiệt độ", [
      pushsaferService.sendNotification(
        isHigh ? "CẢNH BÁO: QUÁ NÓNG" : "CẢNH BÁO: QUÁ LẠNH",
        isHigh
          ? `Nhiệt độ: ${sensorData.temperature}°C. Hệ thống sẽ tưới mát nếu đủ nước.`
          : `Nhiệt độ: ${sensorData.temperature}°C. Cây có thể bị lạnh.`,
        84,
        28
      )
    ]);
  }

  if (
    sensorData.dhtSensorValid !== false &&
    (sensorData.humidity < THRESHOLDS.HUM_LOW || sensorData.humidity > THRESHOLDS.HUM_HIGH) &&
    now - lastSent.hum > COOLDOWN_TIME
  ) {
    lastSent.hum = now;
    const isHigh = sensorData.humidity > THRESHOLDS.HUM_HIGH;
    await safelyRun("độ ẩm không khí", [
      pushsaferService.sendNotification(
        isHigh ? "ĐỘ ẨM KHÔNG KHÍ QUÁ CAO" : "ĐỘ ẨM KHÔNG KHÍ QUÁ THẤP",
        `Độ ẩm không khí hiện tại: ${sensorData.humidity}%.`,
        96,
        1
      )
    ]);
  }

  if (
    sensorData.soilSensorValid !== false &&
    (sensorData.soilMoisture < THRESHOLDS.SOIL_LOW || sensorData.soilMoisture >= THRESHOLDS.SOIL_HIGH) &&
    now - lastSent.soil > COOLDOWN_TIME
  ) {
    lastSent.soil = now;
    const isHigh = sensorData.soilMoisture >= THRESHOLDS.SOIL_HIGH;
    await safelyRun("độ ẩm đất", [
      pushsaferService.sendNotification(
        isHigh ? "CẢNH BÁO: ĐẤT NGẬP ÚNG" : "CẢNH BÁO: ĐẤT QUÁ KHÔ",
        `Độ ẩm đất hiện tại: ${sensorData.soilMoisture}%.`,
        isHigh ? 8 : 2,
        1
      )
    ]);
  }

  if (sensorData.lowWater && now - lastSent.water > COOLDOWN_TIME) {
    lastSent.water = now;
    const detail = sensorData.waterSensorValid
      ? `Mực nước chỉ còn ${sensorData.waterLevel.toFixed(1)} cm (${sensorData.waterPercent}%).`
      : "Không đọc được cảm biến mực nước; máy bơm đã bị khóa an toàn.";
    const users = await User.find({ email: { $exists: true, $ne: "" } })
      .select("email")
      .lean();
    const operations = [
      pushsaferService.sendNotification("CẢNH BÁO: BỂ CẠN NƯỚC", detail, 8, 28),
      ...users.map(user =>
        emailService.sendLowWaterAlert(user.email, {
          waterLevel: sensorData.waterLevel,
          waterPercent: sensorData.waterPercent,
          waterSensorValid: sensorData.waterSensorValid
        })
      )
    ];
    await safelyRun("mực nước", operations);
  }
};

module.exports = { checkAndSendAlert, THRESHOLDS };
