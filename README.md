# PlantCare IoT

PlantCare là hệ thống theo dõi và tưới cây dùng ESP32. ESP32 là nơi thực thi rule an toàn; backend nhận telemetry qua MQTT, phát cảnh báo và lưu snapshot vào MongoDB; frontend chỉ giao tiếp với backend qua API có xác thực.

```text
Cảm biến/thiết bị → ESP32 → MQTT → Node.js API → MongoDB
                                      ↑
                                React frontend
```

## Chân ESP32

| Thiết bị               |    GPIO |
| ---------------------- | ------: |
| DHT11                  |      17 |
| Ultrasonic ECHO / TRIG | 13 / 14 |
| Relay bơm              |      27 |
| Độ ẩm đất              |      35 |
| Ánh sáng               |      34 |
| LED                    |      19 |
| Button chuyển mode     |      18 |
| Buzzer                 |      22 |

Button nối giữa GPIO18 và GND vì firmware dùng `INPUT_PULLUP`. GPIO34 và GPIO35 chỉ dùng làm input analog.

> Lưu ý phần cứng: chân ECHO của HC-SR04 thường ra 5V, cần cầu chia áp/level shifter xuống 3,3V trước GPIO13. Bơm dùng nguồn ngoài phù hợp, nối chung GND với ESP32 và không cấp dòng bơm trực tiếp từ chân GPIO. Nếu dùng relay rời hoặc MOSFET, cần diode chống sức điện động ngược cho tải cảm.

## Logic hoạt động

- Khởi động ở Auto mode.
- Độ ẩm đất dưới 40%: bật bơm; đạt 70%: tắt bơm.
- Nhiệt độ trên 35°C: tưới mát 5 giây; nếu vẫn nóng, chờ cooldown 60 giây trước lần tiếp theo.
- Mực nước dưới 4 cm hoặc cảm biến siêu âm mất tín hiệu nhiều lần: khóa bơm, gửi Pushsafer và email.
- Cảm biến đất phải có ba lần đọc ADC liên tiếp ổn định; tín hiệu hở/chập hoặc dao động mạnh sẽ vô hiệu hóa rule tưới đất.
- DHT11 có kiểm tra miền giá trị và bước nhảy giữa hai chu kỳ; gói nhiễu không kích hoạt rule/cảnh báo nhiệt độ.
- Manual mode vẫn theo dõi cảm biến, nhưng bơm chỉ nhận lệnh từ web.
- Đổi mode bằng web hoặc button; ESP32 bíp một lần khi trạng thái mode thực sự đổi.
- Thiếu sáng: ESP32 bật LED trực tiếp.
- Bơm có giới hạn chạy liên tục 60 giây để bảo vệ phần cứng.

Mọi command web có `commandId`. API chỉ báo thành công sau khi ESP32 publish ACK; nếu broker offline API trả 503, nếu chưa có ACK trả 202, và nếu ESP32 từ chối vì Auto mode/cạn nước API trả 409.

## Chạy backend

Yêu cầu Node.js, MongoDB và MQTT broker.

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

Điền MongoDB, MQTT, JWT, email, Pushsafer và Gemini trong `backend/.env`. `TANK_HEIGHT_CM=15` và `WATER_LOW_CM=4` phải khớp kích thước bể và firmware.

Backend lưu bản ghi định kỳ 5 phút, đồng thời lưu ngay khi pump/mode/LED đổi hoặc có ACK. Snapshot realtime vẫn được cập nhật theo mỗi gói MQTT 2 giây. Cách này tránh tạo khoảng 43.200 document/ngày nhưng không làm dashboard chậm đi.

## Chạy frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Mở `http://localhost:5173`, đăng ký rồi đăng nhập. Frontend không giữ MQTT username/password; token đăng nhập được tự động gắn vào các API sensor, control, forecast, profile và chatbot.

## Build và nạp ESP32

Tạo cấu hình cục bộ rồi điền Wi-Fi 2,4 GHz và MQTT của bạn:

```bash
cd Project
cp include/secrets.example.h include/secrets.h
platformio run
platformio run --target upload
platformio device monitor --baud 115200
```

Hiệu chỉnh `SOIL_RAW_DRY`, `SOIL_RAW_WET`, `LIGHT_DARK_RAW`, `DARK_READS_HIGHER` và `TANK_HEIGHT_CM` theo cảm biến thật trước buổi demo. Relay hiện được cấu hình active-low; đổi `RELAY_ACTIVE_LOW` nếu module của bạn dùng active-high.

`include/secrets.h` bị Git ignore. Các credential từng xuất hiện trong lịch sử repo nên được đổi/rotate trước khi public repository; frontend build mới không còn chứa MQTT credential.

## Kiểm tra trước demo

```bash
cd backend && npm test && npm audit --omit=dev
cd ../frontend && npm run lint && npm run build && npm audit --omit=dev
cd ../Project && platformio run
```

Kịch bản kiểm thử tối thiểu: Auto ẩm đất 39%→bơm ON→70%→OFF; nhiệt độ 36°C→bơm khoảng 5 giây; nước dưới 4 cm→bơm bị khóa và có hai kênh cảnh báo; đổi Auto/Manual bằng cả web lẫn button; Manual bật/tắt bơm; che quang trở→LED bật; rút dây ECHO→sau ba lần đọc bơm bị khóa.
