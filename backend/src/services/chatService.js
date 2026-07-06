const { GoogleGenerativeAI } = require('@google/generative-ai');
const SensorData = require('../models/SensorDataModel'); 
require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const toUTC = (dateStr, timeStr = '00:00') => {
    const vnDate = new Date(`${dateStr}T${timeStr}:00`);
    return new Date(vnDate.getTime() - 7 * 60 * 60 * 1000);
};

const formatVal = (val) => val ? parseFloat(val.toFixed(2)) : 'N/A';

async function getSensorMetrics(metricsStr, startDate, endDate = null, timeStr = null) {
    try {
        console.log(`🤖 Query Data: ${metricsStr} | Start: ${startDate} | End: ${endDate} | Time: ${timeStr}`);
        
        const metrics = metricsStr.split(',').map(m => m.trim());
        const fieldMap = {
            'temperature': { field: 'temperature', unit: '°C' },
            'humidity': { field: 'humidity', unit: '%' },
            'soil_moisture': { field: 'soilMoisture', unit: '%' }, // Lưu ý: Schema bạn để 0-100 hay 0-4095? Mình đang theo Schema mới nhất bạn gửi là 0-100
        };

        if (timeStr) {
            const targetTimeUTC = toUTC(startDate, timeStr);
            const rangeStart = new Date(targetTimeUTC.getTime() - 30 * 60000);
            const rangeEnd = new Date(targetTimeUTC.getTime() + 30 * 60000);

            const record = await SensorData.findOne({
                createdAt: { $gte: rangeStart, $lte: rangeEnd }
            }).sort({ createdAt: 1 });

            if (!record) return { message: `Không tìm thấy dữ liệu nào lúc ${timeStr} ngày ${startDate}.` };

            let responseData = {};
            metrics.forEach(m => {
                if (fieldMap[m]) {
                    responseData[m] = {
                        value: record[fieldMap[m].field],
                        unit: fieldMap[m].unit
                    };
                }
            });

            return {
                type: 'instant',
                date: startDate,
                time: timeStr,
                data: responseData
            };
        }

        const queryEndDate = endDate || startDate; 
        
        const startUTC = toUTC(startDate, '00:00'); 
        const endUTC = toUTC(queryEndDate, '23:59'); 

        let groupStage = { _id: null, count: { $sum: 1 } };
        metrics.forEach(m => {
            if (fieldMap[m]) {
                groupStage[`avg_${m}`] = { $avg: `$${fieldMap[m].field}` };
            }
        });

        const stats = await SensorData.aggregate([
            { $match: { createdAt: { $gte: startUTC, $lte: endUTC } } },
            { $group: groupStage }
        ]);

        if (stats.length === 0) return { message: `Không có dữ liệu trong khoảng ${startDate} đến ${queryEndDate}.` };

        let responseData = {};
        metrics.forEach(m => {
            if (fieldMap[m]) {
                responseData[m] = {
                    avg: formatVal(stats[0][`avg_${m}`]),
                    unit: fieldMap[m].unit
                };
            }
        });

        return {
            type: 'average',
            startDate: startDate,
            endDate: queryEndDate,
            data: responseData,
            record_count: stats[0].count
        };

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

        const dateObj = new Date(record.createdAt);
        const vnTime = new Date(dateObj.getTime() + 7 * 60 * 60 * 1000);
        
        const diffMs = new Date() - vnTime; // So với hiện tại
        const diffMinutes = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMinutes / 60);

        return {
            last_run_time: vnTime.toISOString().replace('T', ' ').substring(0, 19),
            hours_ago: diffHours,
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

        const fieldMap = {
            'temperature': 'temperature',
            'humidity': 'humidity',
            'soil_moisture': 'soilMoisture'
        };
        const dbField = fieldMap[metric];
        if (!dbField) return { error: `Chưa hỗ trợ ${metric}` };

        const startUTC = toUTC(startDate, '00:00');
        const endUTC = toUTC(queryEndDate, '23:59');
        const sortOrder = (type === 'max') ? -1 : 1;

        const record = await SensorData.findOne({
            createdAt: { $gte: startUTC, $lte: endUTC }
        })
        .sort({ [dbField]: sortOrder })
        .select(`${dbField} createdAt`);

        if (!record) return { message: "Không có dữ liệu." };

        const vnDate = new Date(new Date(record.createdAt).getTime() + 7 * 60 * 60 * 1000);

        return {
            metric: metric,
            type: type,
            value: record[dbField],
            timestamp: vnDate.toISOString().replace('T', ' ').substring(0, 19)
        };
    } catch (error) {
        return { error: "Lỗi tìm cực trị." };
    }
}

const tools = [
    {
        functionDeclarations: [
            {
                name: "get_sensor_metrics",
                description: "Lấy dữ liệu cảm biến (nhiệt độ, độ ẩm, đất). Dùng cho câu hỏi về số đo cụ thể HOẶC tính trung bình.",
                parameters: {
                    type: "OBJECT",
                    properties: {
                        metricsStr: { 
                            type: "STRING", 
                            description: "Danh sách chỉ số ngăn cách bằng dấu phẩy. Ví dụ: 'temperature' hoặc 'temperature,humidity' hoặc 'temperature,humidity,soil_moisture'." 
                        },
                        startDate: { type: "STRING", description: "Ngày bắt đầu (YYYY-MM-DD)" },
                        endDate: { type: "STRING", description: "Ngày kết thúc (YYYY-MM-DD). Bỏ trống nếu chỉ hỏi trong 1 ngày." },
                        timeStr: { type: "STRING", description: "Giờ cụ thể (HH:MM) nếu người dùng hỏi mốc giờ. Bỏ trống nếu hỏi trung bình cả ngày." }
                    },
                    required: ["metricsStr", "startDate"],
                },
            },
            {
                name: "get_last_pump_run",
                description: "Kiểm tra lần gần nhất máy bơm hoạt động.",
                parameters: { type: "OBJECT", properties: {} }, // Không cần tham số
            },
            {
                name: "find_extreme_values",
                description: "Tìm thời điểm có giá trị cao nhất hoặc thấp nhất trong một khoảng thời gian.",
                parameters: {
                    type: "OBJECT",
                    properties: {
                        metric: { type: "STRING", description: "Chỉ số cần tìm: 'temperature', 'humidity', 'soil_moisture'." },
                        type: { type: "STRING", description: "'max' (cao nhất) hoặc 'min' (thấp nhất)." },
                        startDate: { type: "STRING", description: "YYYY-MM-DD" },
                        endDate: { type: "STRING", description: "YYYY-MM-DD" }
                    },
                    required: ["metric", "type", "startDate"],
                },
            },
        ],
    },
];

const model = genAI.getGenerativeModel({ 
    model: "gemini-2.5-flash", 
    tools: tools,
    systemInstruction: 
       `Bạn là trợ lý hệ thống tưới cây PlantCareSystem. Đây là 1 đồ án môn Vật lý Ứng dụng cho Công nghệ Thông tin.
        - Thành viên nhóm phát triển: Nguyễn Tấn Lộc - MSSV 23127406, Nguyễn Minh Kha - MSSV 23127200, Nguyễn Trần Thiên Phú - MSSV 23127246
        - Hệ thống sử dụng các cảm biến: Nhiệt độ, Độ ẩm không khí, Độ ẩm đất, Quang trở, Ultrasonic và mạch ESP32
        - Hệ thống sử dụng giao thức MQTT (HiveMQ) và ReactJS cho Frontend, NodeJS và ExpressJS cho Backend.
        - Nếu người dùng có hỏi thông tin về hệ thống, hãy giới thiệu ngắn gọn về hệ thống và các cảm biến.
        - Hệ thống dùng múi giờ UTC+7.
        - Khi user hỏi nhiều chỉ số (vd: "nhiệt độ và độ ẩm"), hãy gộp chúng vào tham số 'metricsStr' cách nhau bởi dấu phẩy (vd: "temperature,humidity").
        - Nếu user hỏi "lần bơm gần nhất", gọi tool 'get_last_pump_run'.
        - Nếu user hỏi "trung bình", KHÔNG điền tham số 'timeStr'.
        - Luôn trả lời ngắn gọn kèm biểu tượng cảm xúc 🌱.`
});

exports.processChat = async (message, history) => {
    try {
        const chat = model.startChat({ history: history || [] });
        
        const now = new Date();
        const vnTime = now.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
        const contextMsg = `[System]: Hôm nay là ${vnTime}. User hỏi: ${message}`;

        let result = await chat.sendMessage(contextMsg);
        let response = result.response;
        let text = response.text();
        const functionCalls = response.functionCalls();

        if (functionCalls?.length > 0) {
            const functionResponses = await Promise.all(
                functionCalls.map(async (call) => {
                    const args = call.args;
                    let apiRes;

                    if (call.name === "get_sensor_metrics") {
                        apiRes = await getSensorMetrics(args.metricsStr, args.startDate, args.endDate, args.timeStr);
                    } else if (call.name === "get_last_pump_run") {
                        apiRes = await getLastPumpRun();
                    } else if (call.name === "find_extreme_values") {
                        apiRes = await findExtremeValues(args.metric, args.type, args.startDate, args.endDate);
                    }
                    
                    return {
                        functionResponse: {
                            name: call.name,
                            response: apiRes,
                        },
                    };
                })
            );
            
            const result2 = await chat.sendMessage(functionResponses);
            text = result2.response.text();
        }

        return text;
    } catch (error) {
        console.error("Chat Error:", error);
        return "Xin lỗi, hệ thống đang bận một chút!";
    }
};