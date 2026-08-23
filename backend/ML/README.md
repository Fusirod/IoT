# PlantCare weather ML

`train_weather_model.py` tải 30 ngày dữ liệu theo giờ gần nhất của TP.HCM từ Open-Meteo và huấn luyện mô hình Ridge hai đầu ra.

Đầu vào của mỗi mẫu:

1. `temp_now`: nhiệt độ ở giờ hiện tại.
2. `humid_now`: độ ẩm không khí ở giờ hiện tại.
3. `sin_hour`: `sin(2πh/24)` của giờ cần dự đoán.
4. `cos_hour`: `cos(2πh/24)` của giờ cần dự đoán.

Đầu ra là nhiệt độ và độ ẩm của giờ kế tiếp. Frontend gọi mô hình lặp để tạo đủ 24 giờ của ngày mai.

Chạy lại huấn luyện:

```powershell
python .\backend\ML\train_weather_model.py
```

Các file sinh ra:

- `backend/ML/hcm_hourly_last_30_days.csv`: dữ liệu huấn luyện.
- `backend/ML/model_weights.json`: trọng số và metadata.
- `frontend/src/models/weatherModelWeights.js`: cùng bộ trọng số để frontend suy luận trực tiếp.
