import weatherModelWeights from './weatherModelWeights';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const dot = (weights, values) => weights.reduce(
  (total, weight, index) => total + weight * values[index],
  0,
);

export const predictNextHour = ({ tempNow, humidNow, targetHour }) => {
  const angle = (2 * Math.PI * targetHour) / 24;
  const rawInputs = [tempNow, humidNow, Math.sin(angle), Math.cos(angle)];
  const normalizedInputs = rawInputs.map(
    (value, index) => (value - weatherModelWeights.input_mean[index]) / weatherModelWeights.input_std[index],
  );
  const designRow = [1, ...normalizedInputs];
  const normalizedOutputs = weatherModelWeights.weights.map((weights) => dot(weights, designRow));

  return {
    temperature: clamp(
      normalizedOutputs[0] * weatherModelWeights.output_std[0] + weatherModelWeights.output_mean[0],
      -10,
      60,
    ),
    humidity: clamp(
      normalizedOutputs[1] * weatherModelWeights.output_std[1] + weatherModelWeights.output_mean[1],
      0,
      100,
    ),
  };
};

export const buildTomorrowForecast = ({ temperature, humidity, now = new Date() }) => {
  if (!Number.isFinite(temperature) || !Number.isFinite(humidity)) return [];

  let state = { temperature, humidity };
  const currentHour = now.getHours();
  const hoursUntilTomorrow = 24 - currentHour;
  const forecast = [];

  for (let step = 1; step <= hoursUntilTomorrow + 23; step += 1) {
    const targetHour = (currentHour + step) % 24;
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

export { weatherModelWeights };
