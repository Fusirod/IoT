const test = require('node:test');
const assert = require('node:assert/strict');

const predictService = require('../src/services/predictService');

test('mô hình thời tiết có đúng bốn đầu vào và hai đầu ra', () => {
  const { weatherModel } = predictService._test;
  assert.deepEqual(weatherModel.feature_order, ['temp_now', 'humid_now', 'sin_hour', 'cos_hour']);
  assert.equal(weatherModel.weights.length, 2);
  assert.equal(weatherModel.weights[0].length, 5);
  assert.equal(weatherModel.weights[1].length, 5);
});

test('dự đoán một giờ luôn trả nhiệt độ và độ ẩm trong miền hợp lệ', () => {
  const result = predictService._test.predictNextHour({
    tempNow: 30,
    humidNow: 75,
    targetHour: 14,
  });

  assert.ok(Number.isFinite(result.temperature));
  assert.ok(Number.isFinite(result.humidity));
  assert.ok(result.temperature >= -10 && result.temperature <= 60);
  assert.ok(result.humidity >= 0 && result.humidity <= 100);
});

test('mô hình tạo đủ 24 giờ của ngày mai', async () => {
  const forecast = await predictService.predict24Hours(new Date(), { temp: 30, hum: 75 });
  assert.equal(forecast.length, 24);
  assert.deepEqual(forecast.map((item) => item.hour), Array.from({ length: 24 }, (_, hour) => hour));
});
