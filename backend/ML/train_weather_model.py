#!/usr/bin/env python3
"""Train a small hourly temperature/humidity model for Ho Chi Minh City.

The script intentionally uses only Python's standard library so it can be run
without creating another dependency environment. It downloads the latest 30
complete days available from Open-Meteo, trains a two-output ridge regression,
and exports weights for both the Node.js backend and React frontend.
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import sys
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Iterable
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")


API_URL = "https://archive-api.open-meteo.com/v1/archive"
HCM_LATITUDE = 10.8231
HCM_LONGITUDE = 106.6297
TIMEZONE = "Asia/Bangkok"
ARCHIVE_DELAY_DAYS = 5
WINDOW_DAYS = 30
FEATURE_ORDER = ["temp_now", "humid_now", "sin_hour", "cos_hour"]


@dataclass(frozen=True)
class WeatherRow:
    timestamp: datetime
    temperature: float
    humidity: float


def parse_args() -> argparse.Namespace:
    ml_dir = Path(__file__).resolve().parent
    repo_root = ml_dir.parent.parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--end-date",
        type=date.fromisoformat,
        help="Ngày cuối của cửa sổ huấn luyện (YYYY-MM-DD). Mặc định: hôm nay trừ 5 ngày.",
    )
    parser.add_argument("--days", type=int, default=WINDOW_DAYS, help="Số ngày dữ liệu, mặc định 30.")
    parser.add_argument("--ridge", type=float, default=0.05, help="Hệ số regularization Ridge.")
    parser.add_argument("--data-output", type=Path, default=ml_dir / "hcm_hourly_last_30_days.csv")
    parser.add_argument("--model-output", type=Path, default=ml_dir / "model_weights.json")
    parser.add_argument(
        "--frontend-output",
        type=Path,
        default=repo_root / "frontend" / "src" / "models" / "weatherModelWeights.js",
    )
    args = parser.parse_args()
    if args.days < 7:
        parser.error("--days phải từ 7 trở lên")
    if args.ridge < 0:
        parser.error("--ridge không được âm")
    return args


def fetch_hourly_weather(start_date: date, end_date: date) -> list[WeatherRow]:
    query = urlencode(
        {
            "latitude": HCM_LATITUDE,
            "longitude": HCM_LONGITUDE,
            "start_date": start_date.isoformat(),
            "end_date": end_date.isoformat(),
            "hourly": "temperature_2m,relative_humidity_2m",
            "timezone": TIMEZONE,
        }
    )
    request = Request(f"{API_URL}?{query}", headers={"User-Agent": "PlantCare-ML/1.0"})
    try:
        with urlopen(request, timeout=45) as response:
            payload = json.load(response)
    except HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Open-Meteo trả HTTP {exc.code}: {detail}") from exc
    except URLError as exc:
        raise RuntimeError(f"Không kết nối được Open-Meteo: {exc.reason}") from exc

    hourly = payload.get("hourly", {})
    times = hourly.get("time", [])
    temperatures = hourly.get("temperature_2m", [])
    humidities = hourly.get("relative_humidity_2m", [])
    if not times or not (len(times) == len(temperatures) == len(humidities)):
        raise RuntimeError("Open-Meteo không trả về chuỗi dữ liệu theo giờ hợp lệ")

    rows = []
    for time_text, temperature, humidity in zip(times, temperatures, humidities):
        if temperature is None or humidity is None:
            continue
        rows.append(
            WeatherRow(
                timestamp=datetime.fromisoformat(time_text),
                temperature=float(temperature),
                humidity=float(humidity),
            )
        )
    if len(rows) < 24 * 7:
        raise RuntimeError(f"Chỉ nhận được {len(rows)} giờ hợp lệ; cần tối thiểu 168 giờ")
    return rows


def write_csv(rows: Iterable[WeatherRow], output: Path) -> None:
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(["time", "temperature_2m_c", "relative_humidity_2m_percent"])
        for row in rows:
            writer.writerow([row.timestamp.isoformat(timespec="minutes"), row.temperature, row.humidity])


def build_samples(rows: list[WeatherRow]) -> tuple[list[list[float]], list[list[float]]]:
    features: list[list[float]] = []
    targets: list[list[float]] = []
    for current, following in zip(rows, rows[1:]):
        if following.timestamp - current.timestamp != timedelta(hours=1):
            continue
        angle = 2.0 * math.pi * following.timestamp.hour / 24.0
        features.append(
            [current.temperature, current.humidity, math.sin(angle), math.cos(angle)]
        )
        targets.append([following.temperature, following.humidity])
    if len(features) < 100:
        raise RuntimeError("Không đủ cặp giờ liên tiếp để huấn luyện")
    return features, targets


def column_stats(matrix: list[list[float]]) -> tuple[list[float], list[float]]:
    columns = len(matrix[0])
    means = [sum(row[col] for row in matrix) / len(matrix) for col in range(columns)]
    stds = []
    for col, mean in enumerate(means):
        variance = sum((row[col] - mean) ** 2 for row in matrix) / len(matrix)
        stds.append(max(math.sqrt(variance), 1e-9))
    return means, stds


def normalize(matrix: list[list[float]], means: list[float], stds: list[float]) -> list[list[float]]:
    return [[(value - means[col]) / stds[col] for col, value in enumerate(row)] for row in matrix]


def solve_linear_system(matrix: list[list[float]], vector: list[float]) -> list[float]:
    size = len(vector)
    augmented = [matrix[row][:] + [vector[row]] for row in range(size)]
    for pivot in range(size):
        best = max(range(pivot, size), key=lambda row: abs(augmented[row][pivot]))
        if abs(augmented[best][pivot]) < 1e-12:
            raise RuntimeError("Ma trận huấn luyện suy biến")
        augmented[pivot], augmented[best] = augmented[best], augmented[pivot]
        pivot_value = augmented[pivot][pivot]
        augmented[pivot] = [value / pivot_value for value in augmented[pivot]]
        for row in range(size):
            if row == pivot:
                continue
            factor = augmented[row][pivot]
            augmented[row] = [
                augmented[row][col] - factor * augmented[pivot][col]
                for col in range(size + 1)
            ]
    return [augmented[row][-1] for row in range(size)]


def fit_ridge(features: list[list[float]], targets: list[list[float]], alpha: float) -> list[list[float]]:
    design = [[1.0, *row] for row in features]
    width = len(design[0])
    xtx = [[0.0 for _ in range(width)] for _ in range(width)]
    for row in design:
        for i in range(width):
            for j in range(width):
                xtx[i][j] += row[i] * row[j]
    for index in range(1, width):
        xtx[index][index] += alpha

    weights = []
    for target_col in range(len(targets[0])):
        xty = [
            sum(row[col] * targets[index][target_col] for index, row in enumerate(design))
            for col in range(width)
        ]
        weights.append(solve_linear_system(xtx, xty))
    return weights


def predict(features: list[list[float]], weights: list[list[float]]) -> list[list[float]]:
    return [
        [sum(weight * value for weight, value in zip(output_weights, [1.0, *row])) for output_weights in weights]
        for row in features
    ]


def regression_metrics(actual: list[list[float]], predicted: list[list[float]]) -> dict[str, dict[str, float]]:
    names = ["temperature", "humidity"]
    result = {}
    for col, name in enumerate(names):
        errors = [pred[col] - truth[col] for truth, pred in zip(actual, predicted)]
        mae = sum(abs(error) for error in errors) / len(errors)
        rmse = math.sqrt(sum(error * error for error in errors) / len(errors))
        result[name] = {"mae": round(mae, 4), "rmse": round(rmse, 4)}
    return result


def train_model(features: list[list[float]], targets: list[list[float]], alpha: float) -> tuple[dict, dict]:
    split = max(1, int(len(features) * 0.8))
    train_x, test_x = features[:split], features[split:]
    train_y, test_y = targets[:split], targets[split:]

    train_x_mean, train_x_std = column_stats(train_x)
    train_y_mean, train_y_std = column_stats(train_y)
    evaluation_weights = fit_ridge(
        normalize(train_x, train_x_mean, train_x_std),
        normalize(train_y, train_y_mean, train_y_std),
        alpha,
    )
    test_prediction_norm = predict(normalize(test_x, train_x_mean, train_x_std), evaluation_weights)
    test_prediction = [
        [row[col] * train_y_std[col] + train_y_mean[col] for col in range(2)]
        for row in test_prediction_norm
    ]
    metrics = regression_metrics(test_y, test_prediction)

    input_mean, input_std = column_stats(features)
    output_mean, output_std = column_stats(targets)
    final_weights = fit_ridge(
        normalize(features, input_mean, input_std),
        normalize(targets, output_mean, output_std),
        alpha,
    )
    model = {
        "model_type": "standardized_multi_output_ridge_regression",
        "feature_order": FEATURE_ORDER,
        "target_order": ["temperature_next_hour", "humidity_next_hour"],
        "input_mean": input_mean,
        "input_std": input_std,
        "output_mean": output_mean,
        "output_std": output_std,
        "weights": final_weights,
        "ridge_alpha": alpha,
    }
    return model, metrics


def round_floats(value, digits: int = 10):
    if isinstance(value, float):
        return round(value, digits)
    if isinstance(value, list):
        return [round_floats(item, digits) for item in value]
    if isinstance(value, dict):
        return {key: round_floats(item, digits) for key, item in value.items()}
    return value


def write_json(model: dict, output: Path) -> None:
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(round_floats(model), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def write_frontend_weights(model: dict, output: Path) -> None:
    output.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(round_floats(model), ensure_ascii=False, indent=2)
    content = (
        "// File tự động tạo bởi backend/ML/train_weather_model.py. Không sửa thủ công.\n"
        f"const weatherModelWeights = {serialized};\n\n"
        "export default weatherModelWeights;\n"
    )
    output.write_text(content, encoding="utf-8")


def main() -> int:
    args = parse_args()
    end_date = args.end_date or (date.today() - timedelta(days=ARCHIVE_DELAY_DAYS))
    start_date = end_date - timedelta(days=args.days - 1)
    print(f"Đang tải dữ liệu TP.HCM từ {start_date} đến {end_date}...")
    rows = fetch_hourly_weather(start_date, end_date)
    write_csv(rows, args.data_output)
    features, targets = build_samples(rows)
    model, metrics = train_model(features, targets, args.ridge)
    model.update(
        {
            "trained_at": datetime.now().astimezone().isoformat(timespec="seconds"),
            "data_source": API_URL,
            "location": {
                "name": "Ho Chi Minh City",
                "latitude": HCM_LATITUDE,
                "longitude": HCM_LONGITUDE,
                "timezone": TIMEZONE,
            },
            "training_period": {"start": start_date.isoformat(), "end": end_date.isoformat()},
            "samples": len(features),
            "holdout_metrics": metrics,
        }
    )
    write_json(model, args.model_output)
    write_frontend_weights(model, args.frontend_output)
    print(f"Đã lưu {len(rows)} dòng dữ liệu tại {args.data_output}")
    print(f"Đã huấn luyện với {len(features)} mẫu và lưu trọng số tại {args.model_output}")
    print(f"Đã xuất trọng số frontend tại {args.frontend_output}")
    print(json.dumps(metrics, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (RuntimeError, ValueError) as exc:
        print(f"Lỗi: {exc}", file=sys.stderr)
        raise SystemExit(1) from exc
