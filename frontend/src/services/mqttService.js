import mqtt from 'mqtt';

const MQTT_BROKER = "wss://4ba6b177565342f9b59bc122900d7dd0.s1.eu.hivemq.cloud:8884/mqtt";

const mqttOptions = {
  clientId: `plantCare_${Math.random().toString(16).slice(3)}`, 
  username: "plantcare", 
  password: "plantCare123",
  keepalive: 60,
  protocolId: 'MQTT',
  protocolVersion: 4,
  clean: true,
  reconnectPeriod: 1000,
  connectTimeout: 30 * 1000,
};

const TOPICS = {
  DATA: 'plant/sensor/dataPublish',
};

export const connectToMQTT = (onMessageReceived) => {
  console.log("Đang kết nối tới MQTT Broker");
  const client = mqtt.connect(MQTT_BROKER, mqttOptions);

  client.on('connect', () => {
    console.log('Kết nối thành công tới HiveMQ');

    client.subscribe(TOPICS.DATA, (err) => {
      if (!err) {
        console.log(`Đã đăng ký nhận tin từ topic: ${TOPICS.DATA}`);
      }
    });
  });

  client.on('message', (topic, message) => {
    const payload = message.toString();
    if (topic === TOPICS.DATA) {
      // console.log(`Tin nhắn mới từ ${topic}:`, payload);
      if (onMessageReceived) 
        onMessageReceived(payload);
    }
  });

  client.on('error', (err) => {
    console.error('Lỗi kết nối:', err);
    client.end();
  });

  return client;
};