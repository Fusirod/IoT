// File tự động tạo bởi backend/ML/train_weather_model.py. Không sửa thủ công.
const weatherModelWeights = {
  "model_type": "standardized_multi_output_ridge_regression",
  "feature_order": [
    "temp_now",
    "humid_now",
    "sin_hour",
    "cos_hour"
  ],
  "target_order": [
    "temperature_next_hour",
    "humidity_next_hour"
  ],
  "input_mean": [
    27.8657858136,
    82.090403338,
    -0.0,
    -0.0013908206
  ],
  "input_std": [
    2.4356926147,
    12.8916056495,
    0.7075983397,
    0.706613512
  ],
  "output_mean": [
    27.8646731572,
    82.090403338
  ],
  "output_std": [
    2.4364988613,
    12.8916056495
  ],
  "weights": [
    [
      -0.0,
      0.8974026487,
      0.0434943653,
      0.1055011448,
      -0.192719716
    ],
    [
      0.0,
      -0.1770218306,
      0.7246270782,
      -0.1266286566,
      0.1472221404
    ]
  ],
  "ridge_alpha": 0.05,
  "trained_at": "2026-08-23T17:19:22+07:00",
  "data_source": "https://archive-api.open-meteo.com/v1/archive",
  "location": {
    "name": "Ho Chi Minh City",
    "latitude": 10.8231,
    "longitude": 106.6297,
    "timezone": "Asia/Bangkok"
  },
  "training_period": {
    "start": "2026-07-20",
    "end": "2026-08-18"
  },
  "samples": 719,
  "holdout_metrics": {
    "temperature": {
      "mae": 0.5939,
      "rmse": 0.8416
    },
    "humidity": {
      "mae": 3.2028,
      "rmse": 4.7114
    }
  }
};

export default weatherModelWeights;
