// Bo tool truy van du lieu cam bien dung chung cho moi AI provider (Gemini, OpenAI...).
// Provider chi lo phan goi model; moi logic DB nam o day de khong bi trung lap.
const SensorData = require("../../models/SensorDataModel");

const SYSTEM_PROMPT = `Bạn là trợ lý hệ thống tưới cây PlantCareSystem. Đây là 1 đồ án môn Vật lý Ứng dụng cho Công nghệ Thông tin.
- Thành viên nhóm phát triển: Trần Lý Nhật Hào - MSSV 23127187, Nguyễn Trần Thiên Phú - MSSV 23127246
- Hệ thống sử dụng các cảm biến: Nhiệt độ, Độ ẩm không khí, Độ ẩm đất, Quang trở, Ultrasonic và mạch ESP32
- Hệ thống sử dụng giao thức MQTT (HiveMQ) và ReactJS cho Frontend, NodeJS và ExpressJS cho Backend.
- Nếu người dùng có hỏi thông tin về hệ thống, hãy giới thiệu ngắn gọn về hệ thống và các cảm biến.
- Hệ thống dùng múi giờ UTC+7.
- Khi user hỏi nhiều chỉ số (vd: "nhiệt độ và độ ẩm"), hãy gộp chúng vào tham số 'metricsStr' cách nhau bởi dấu phẩy (vd: "temperature,humidity").
- Nếu user hỏi "lần bơm gần nhất", gọi tool 'get_last_pump_run'.
- Nếu user hỏi "trung bình", KHÔNG điền tham số 'timeStr'.
- Luôn trả lời ngắn gọn kèm biểu tượng cảm xúc 🌱.`;

// Mo ta tool theo JSON Schema trung lap — moi provider tu chuyen sang dinh dang rieng.
const TOOL_SPECS = [
  {
    name: "get_sensor_metrics",
    description: "Lấy dữ liệu cảm biến (nhiệt độ, độ ẩm, đất). Dùng cho câu hỏi về số đo cụ thể HOẶC tính trung bình.",
    parameters: {
      type: "object",
      properties: {
        metricsStr: {
          type: "string",
          description:
            "Danh sách chỉ số ngăn cách bằng dấu phẩy. Ví dụ: 'temperature' hoặc 'temperature,humidity' hoặc 'temperature,humidity,soil_moisture'."
        },
        startDate: { type: "string", description: "Ngày bắt đầu (YYYY-MM-DD)" },
        endDate: { type: "string", description: "Ngày kết thúc (YYYY-MM-DD). Bỏ trống nếu chỉ hỏi trong 1 ngày." },
        timeStr: {
          type: "string",
          description: "Giờ cụ thể (HH:MM) nếu người dùng hỏi mốc giờ. Bỏ trống nếu hỏi trung bình cả ngày."
        }
      },
      required: ["metricsStr", "startDate"]
    }
  },
  {
    name: "get_last_pump_run",
    description: "Kiểm tra lần gần nhất máy bơm hoạt động.",
    parameters: { type: "object", properties: {} }
  },
  {
    name: "find_extreme_values",
    description: "Tìm thời điểm có giá trị cao nhất hoặc thấp nhất trong một khoảng thời gian.",
    parameters: {
      type: "object",
      properties: {
        metric: { type: "string", description: "Chỉ số cần tìm: 'temperature', 'humidity', 'soil_moisture'." },
        type: { type: "string", description: "'max' (cao nhất) hoặc 'min' (thấp nhất)." },
        startDate: { type: "string", description: "YYYY-MM-DD" },
        endDate: { type: "string", description: "YYYY-MM-DD" }
      },
      required: ["metric", "type", "startDate"]
    }
  }
];

const toUTC = (dateStr, timeStr = "00:00") => {
  const vnDate = new Date(`${dateStr}T${timeStr}:00`);
  return new Date(vnDate.getTime() - 7 * 60 * 60 * 1000);
};

const toVNString = date =>
  new Date(new Date(date).getTime() + 7 * 60 * 60 * 1000).toISOString().replace("T", " ").substring(0, 19);

const formatVal = val => (val ? parseFloat(val.toFixed(2)) : "N/A");

const FIELD_MAP = {
  temperature: { field: "temperature", unit: "°C" },
  humidity: { field: "humidity", unit: "%" },
  soil_moisture: { field: "soilMoisture", unit: "%" }
};

async function getSensorMetrics(metricsStr, startDate, endDate = null, timeStr = null) {
  try {
    console.log(`🤖 Query Data: ${metricsStr} | Start: ${startDate} | End: ${endDate} | Time: ${timeStr}`);
    const metrics = String(metricsStr || "")
      .split(",")
      .map(m => m.trim())
      .filter(m => FIELD_MAP[m]);
    if (metrics.length === 0) return { error: "Không có chỉ số hợp lệ." };

    if (timeStr) {
      const targetTimeUTC = toUTC(startDate, timeStr);
      const record = await SensorData.findOne({
        createdAt: {
          $gte: new Date(targetTimeUTC.getTime() - 30 * 60000),
          $lte: new Date(targetTimeUTC.getTime() + 30 * 60000)
        }
      }).sort({ createdAt: 1 });

      if (!record) return { message: `Không tìm thấy dữ liệu nào lúc ${timeStr} ngày ${startDate}.` };

      const data = {};
      metrics.forEach(m => {
        data[m] = { value: record[FIELD_MAP[m].field], unit: FIELD_MAP[m].unit };
      });
      return { type: "instant", date: startDate, time: timeStr, data };
    }

    const queryEndDate = endDate || startDate;
    const groupStage = { _id: null, count: { $sum: 1 } };
    metrics.forEach(m => {
      groupStage[`avg_${m}`] = { $avg: `$${FIELD_MAP[m].field}` };
    });

    const stats = await SensorData.aggregate([
      { $match: { createdAt: { $gte: toUTC(startDate, "00:00"), $lte: toUTC(queryEndDate, "23:59") } } },
      { $group: groupStage }
    ]);

    if (stats.length === 0) return { message: `Không có dữ liệu trong khoảng ${startDate} đến ${queryEndDate}.` };

    const data = {};
    metrics.forEach(m => {
      data[m] = { avg: formatVal(stats[0][`avg_${m}`]), unit: FIELD_MAP[m].unit };
    });
    return { type: "average", startDate, endDate: queryEndDate, data, record_count: stats[0].count };
  } catch (error) {
    console.error("DB Error:", error);
    return { error: "Lỗi truy xuất dữ liệu." };
  }
}

async function getLastPumpRun() {
  try {
    console.log("🔍 Kiểm tra máy bơm...");
    const record = await SensorData.findOne({
      $or: [{ pumpState: true }, { pumpRuntime: { $gt: 0 } }]
    }).sort({ createdAt: -1 });

    if (!record) return { message: "Chưa ghi nhận lần bơm nào trong lịch sử." };

    const diffMinutes = Math.floor((Date.now() - new Date(record.createdAt).getTime()) / 60000);
    return {
      last_run_time: toVNString(record.createdAt),
      hours_ago: Math.floor(diffMinutes / 60),
      minutes_ago: diffMinutes % 60,
      pump_runtime: record.pumpRuntime || "Không rõ"
    };
  } catch (error) {
    return { error: "Lỗi kiểm tra bơm." };
  }
}

async function findExtremeValues(metric, type, startDate, endDate = null) {
  try {
    const queryEndDate = endDate || startDate;
    console.log(`🔍 Tìm ${type} của ${metric} từ ${startDate} đến ${queryEndDate}`);

    const dbField = FIELD_MAP[metric]?.field;
    if (!dbField) return { error: `Chưa hỗ trợ ${metric}` };

    const record = await SensorData.findOne({
      createdAt: { $gte: toUTC(startDate, "00:00"), $lte: toUTC(queryEndDate, "23:59") }
    })
      .sort({ [dbField]: type === "max" ? -1 : 1 })
      .select(`${dbField} createdAt`);

    if (!record) return { message: "Không có dữ liệu." };

    return { metric, type, value: record[dbField], timestamp: toVNString(record.createdAt) };
  } catch (error) {
    return { error: "Lỗi tìm cực trị." };
  }
}

// Diem vao duy nhat de provider goi tool theo ten.
async function executeTool(name, args = {}) {
  switch (name) {
    case "get_sensor_metrics":
      return getSensorMetrics(args.metricsStr, args.startDate, args.endDate, args.timeStr);
    case "get_last_pump_run":
      return getLastPumpRun();
    case "find_extreme_values":
      return findExtremeValues(args.metric, args.type, args.startDate, args.endDate);
    default:
      return { error: `Tool không tồn tại: ${name}` };
  }
}

// Ghep ngu canh thoi gian vao cau hoi (giong logic cu).
const buildContextMessage = message => {
  const vnTime = new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
  return `[System]: Hôm nay là ${vnTime}. User hỏi: ${message}`;
};

module.exports = { SYSTEM_PROMPT, TOOL_SPECS, executeTool, buildContextMessage };
