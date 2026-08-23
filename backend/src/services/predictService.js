const SensorData = require('../models/SensorDataModel');
const weatherModel = require('../../ML/model_weights.json');

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const predictNextHour = ({ tempNow, humidNow, targetHour }) => {
  const angle = (2 * Math.PI * targetHour) / 24;
  const rawInputs = [tempNow, humidNow, Math.sin(angle), Math.cos(angle)];
  const normalizedInputs = rawInputs.map(
    (value, index) => (value - weatherModel.input_mean[index]) / weatherModel.input_std[index],
  );
  const designRow = [1, ...normalizedInputs];
  const normalizedOutputs = weatherModel.weights.map((weights) => (
    weights.reduce((total, weight, index) => total + weight * designRow[index], 0)
  ));

  return {
    temperature: clamp(
      normalizedOutputs[0] * weatherModel.output_std[0] + weatherModel.output_mean[0],
      -10,
      60,
    ),
    humidity: clamp(
      normalizedOutputs[1] * weatherModel.output_std[1] + weatherModel.output_mean[1],
      0,
      100,
    ),
  };
};

exports.predict24Hours = async (_targetDate, currentReadings) => {
  if (!Number.isFinite(currentReadings?.temp) || !Number.isFinite(currentReadings?.hum)) {
    return [];
  }

  const currentHourVN = (new Date().getUTCHours() + 7) % 24;
  const hoursUntilTomorrow = 24 - currentHourVN;
  let state = {
    temperature: currentReadings.temp,
    humidity: currentReadings.hum,
  };
  const forecast = [];

  for (let step = 1; step <= hoursUntilTomorrow + 23; step += 1) {
    const targetHour = (currentHourVN + step) % 24;
    state = predictNextHour({
      tempNow: state.temperature,
      humidNow: state.humidity,
      targetHour,
    });

    if (step >= hoursUntilTomorrow) {
      forecast.push({
        hour: targetHour,
        temperature: Number(state.temperature.toFixed(1)),
        humidity: Number(state.humidity.toFixed(1)),
        reliability: 'ml',
      });
    }
  }

  return forecast;
};

exports.updateModelWithRealData = async (newData) => {
  try {
    const sensorEntry = new SensorData(newData);
    await sensorEntry.save();
    return sensorEntry;
  } catch (error) {
    throw new Error(`Lỗi khi cập nhật dữ liệu huấn luyện: ${error.message}`);
  }
};

exports._test = {
  predictNextHour,
  weatherModel,
};
