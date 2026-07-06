const SensorData = require('../models/SensorDataModel');

const calculateDecay = (distanceInHours) => {
    const lambda = 12; 
    return Math.exp(-distanceInHours / lambda);
};

exports.predict24Hours = async (targetDate, currentReadings) => {
    const targetMonth = targetDate.getMonth() + 1; 

    const stats = await SensorData.aggregate([
        {
            $project: {
                temperature: 1, humidity: 1,
                hour: { $hour: { date: "$createdAt", timezone: "+07:00" } },
                month: { $month: { date: "$createdAt", timezone: "+07:00" } }
            }
        },
        { $match: { month: targetMonth } },
        {
            $group: {
                _id: "$hour", 
                avgTemp: { $avg: "$temperature" },
                avgHum: { $avg: "$humidity" },
                sampleCount: { $sum: 1 } 
            }
        },
        { $sort: { _id: 1 } }
    ]);

    let tempBias = 0;
    let humBias = 0;

    const now = new Date();
    const currentHourVN = (now.getUTCHours() + 7) % 24; 

    const historyNow = stats.find(item => item._id === currentHourVN);

    if (currentReadings && historyNow) {
        tempBias = currentReadings.temp - historyNow.avgTemp;
        humBias = currentReadings.hum - historyNow.avgHum;

        console.log(`[AI Logic] Hiện tại (${currentHourVN}h): ${currentReadings.temp}°C. Lịch sử: ${historyNow.avgTemp.toFixed(1)}°C.`);
        console.log(`[AI Logic] Độ lệch gốc (Bias): ${tempBias.toFixed(2)}°C. Sẽ giảm dần trong 24h tới.`);
    }

    const fullDayForecast = [];
    
    for (let i = 0; i < 24; i++) {
        const hourData = stats.find(item => item._id === i);
        
        if (hourData) {
            const hoursDistance = (24 - currentHourVN) + i;

            const decayFactor = calculateDecay(hoursDistance);

            let predictedTemp = hourData.avgTemp + (tempBias * decayFactor);
            let predictedHum = hourData.avgHum + (humBias * decayFactor);

            predictedHum = Math.max(0, Math.min(100, predictedHum));

            fullDayForecast.push({
                hour: i,
                temperature: parseFloat(predictedTemp.toFixed(1)),
                humidity: parseFloat(predictedHum.toFixed(1)),
                
                _debug: {
                    historical: parseFloat(hourData.avgTemp.toFixed(1)),
                    biasUsed: parseFloat((tempBias * decayFactor).toFixed(2)),
                    decayFactor: parseFloat(decayFactor.toFixed(2)),
                    hoursAway: hoursDistance
                },
                reliability: "high"
            });
        } else {
            fullDayForecast.push({
                hour: i,
                temperature: null,
                humidity: null,
                reliability: "none"
            });
        }
    }

    return fullDayForecast;
};

exports.updateModelWithRealData = async (newData) => {
    try {
        const sensorEntry = new SensorData(newData);
        await sensorEntry.save();
        return sensorEntry;
    } catch (error) {
        throw new Error("Lỗi khi cập nhật dữ liệu huấn luyện: " + error.message);
    }
};