const mqtt = require('mqtt');
const SensorData = require('../models/SensorDataModel');
const alertController = require('../controllers/alertController');

let mqttClient = null;

const TANK_HEIGHT = 100; 

const calculateWaterPercent = (dist) => {
  if (dist === undefined || dist === null) return 0;
  if (dist > TANK_HEIGHT) return 0;
  const waterLevel = TANK_HEIGHT - dist;
  const percent = (waterLevel / TANK_HEIGHT) * 100;
  return Math.max(0, Math.min(100, Math.round(percent)));
};

const connectMQTT = () => {
  const client = mqtt.connect(process.env.MQTT_HOST, {
    username: process.env.MQTT_USER, 
    password: process.env.MQTT_PASS, 
  });

  client.on('connect', () => {
    console.log(`MQTT kết nối đến ${process.env.MQTT_HOST}`);
    
    client.subscribe(process.env.MQTT_TOPIC_DATA, (err) => {
      if (!err) {
        console.log(`Subscribed đến topic: ${process.env.MQTT_TOPIC_DATA}`);
      }
    });
  });

  client.on('message', async (topic, message) => {
    if (topic === process.env.MQTT_TOPIC_DATA) {
      const payload = message.toString();
      // console.log(`Received: ${payload}`);

      try {
        const data = JSON.parse(payload);

        const alertData = {
            temp: data.temp,
            hum: data.hum,
            soil: data.soil,  
            waterPercent: calculateWaterPercent(data.water) 
        };

        alertController.checkAndSendAlert(alertData);

        const newRecord = new SensorData({
          temperature: data.temp,
          humidity: data.hum,
          soilMoisture: data.soil,
          waterDistance: data.water,
          lightLevel: data.light,
          pumpState: data.pump === 1,
          pumpRuntime: data.runtime || 0
        });

        await newRecord.save();
        console.log('Đã lưu dữ liệu vào MongoDB');

      } catch (err) {
        console.error('Lỗi khi xử lý tin nhắn MQTT:', err.message);
      }
    }
  });
  mqttClient = client;
  return client;
};

const sendCommand = (device, status) => {
  if (mqttClient && mqttClient.connected) {
    const topic = process.env.MQTT_TOPIC_CONTROL;
    const payload = JSON.stringify({ device, status });

    mqttClient.publish(topic, payload, { qos: 1 }, (err) => {
      if (err)
        console.error('Lỗi gửi lệnh MQTT: ', err);
      else
        console.log(`Gửi lệnh đến ${topic}: ${payload}`);
    });
  } else {
    console.error('MQTT Client chưa kết nối');
  }
}

module.exports = { connectMQTT, sendCommand };



