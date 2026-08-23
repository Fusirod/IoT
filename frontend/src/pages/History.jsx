import { useCallback, useEffect, useState } from 'react';
import { FaChartLine, FaSyncAlt } from 'react-icons/fa';
import { isAfter, subHours } from 'date-fns';

import SensorChart from '../components/charts/SensorChart';
import WeeklyChart from '../components/charts/WeeklyChart';
import DataTable from '../components/tables/DataTable';
import WeatherChart from '../components/charts/WeatherChart';
import apiClient from '../services/apiClient';
import { buildTomorrowForecast } from '../models/weatherModel';

const TANK_HEIGHT_CM = 15;
const METRIC_LABELS = {
  temp: { label: 'Nhiệt độ', unit: '°C' },
  hum: { label: 'Độ ẩm không khí', unit: '%' },
  soil: { label: 'Độ ẩm đất', unit: '%' },
  light: { label: 'Ánh sáng', unit: '%' },
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const formatSensorData = (sensorData) => sensorData.map((item) => {
  const fallbackWaterLevel = clamp(TANK_HEIGHT_CM - (item.waterDistance || 0), 0, TANK_HEIGHT_CM);
  const waterPercent = item.waterPercent ?? Math.round((fallbackWaterLevel / TANK_HEIGHT_CM) * 100);
  const fallbackLight = 100 - Math.round(((item.lightLevel || 0) / 4095) * 100);

  return {
    id: item._id,
    timestamp: item.createdAt,
    temp: item.dhtSensorValid === false ? null : item.temperature,
    hum: item.dhtSensorValid === false ? null : item.humidity,
    soil: item.soilSensorValid === false ? null : item.soilMoisture,
    soilValid: item.soilSensorValid !== false,
    waterlevel: clamp(waterPercent, 0, 100),
    light: clamp(item.lightPercent ?? fallbackLight, 0, 100),
    pump: Boolean(item.pumpState),
    mode: item.autoMode === false ? 'Manual' : 'Auto',
  };
});

export default function History() {
  const [allData, setAllData] = useState([]);
  const [chartData24h, setChartData24h] = useState([]);
  const [loading, setLoading] = useState(false);
  const [weeklyMetric, setWeeklyMetric] = useState('temp');
  const [forecastData, setForecastData] = useState([]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const [historyResult, latestResult] = await Promise.allSettled([
        apiClient.get('/api/sensors/history?limit=10000'),
        apiClient.get('/api/sensors/latest'),
      ]);

      if (historyResult.status === 'fulfilled') {
        const formatted = formatSensorData(historyResult.value.data).reverse();
        const twentyFourHoursAgo = subHours(new Date(), 24);
        setAllData(formatted);
        setChartData24h(formatted.filter((item) => isAfter(new Date(item.timestamp), twentyFourHoursAgo)));
      } else {
        console.error('Lỗi khi tải dữ liệu lịch sử:', historyResult.reason?.message);
      }

      if (latestResult.status === 'fulfilled') {
        const latest = latestResult.value.data;
        setForecastData(buildTomorrowForecast({
          temperature: latest?.temperature,
          humidity: latest?.humidity,
        }));
      } else {
        console.error('Lỗi khi tải dữ liệu hiện tại để dự báo:', latestResult.reason?.message);
        setForecastData([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const currentMetric = METRIC_LABELS[weeklyMetric];

  return (
    <div className="space-y-10 pb-10">
      <div className="flex justify-between items-center bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
        <div>
          <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <FaChartLine className="text-emerald-600" />
            Giám sát dữ liệu
          </h2>
          <p className="text-sm text-gray-500 mt-1">Phân tích chi tiết dữ liệu cảm biến</p>
        </div>
        <button
          type="button"
          aria-label="Làm mới dữ liệu"
          onClick={refreshAll}
          disabled={loading}
          className={`p-2.5 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 transition disabled:opacity-60 ${loading ? 'animate-spin' : ''}`}
        >
          <FaSyncAlt />
        </button>
      </div>

      <section>
        <h3 className="text-lg font-bold text-gray-700 mb-4 border-l-4 border-emerald-500 pl-3">
          1. Diễn biến trong 24 giờ qua
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SensorChart title="Nhiệt độ" data={chartData24h} dataKey="temp" unit="°C" color="#EF4444" />
          <SensorChart title="Độ ẩm không khí" data={chartData24h} dataKey="hum" unit="%" color="#10B981" />
          <SensorChart title="Độ ẩm đất" data={chartData24h} dataKey="soil" unit="%" color="#3B82F6" />
          <SensorChart title="Mực nước" data={chartData24h} dataKey="waterlevel" unit="%" color="#06b6d4" />
          <SensorChart title="Ánh sáng" data={chartData24h} dataKey="light" unit="%" color="#EAB308" />
        </div>
      </section>

      <section>
        <div className="flex flex-col lg:flex-row justify-between lg:items-center gap-3 mb-4">
          <h3 className="text-lg font-bold text-gray-700 border-l-4 border-blue-500 pl-3">
            2. Tổng hợp dữ liệu (4 tuần)
          </h3>
          <div className="flex flex-wrap bg-white rounded-lg p-1 border border-gray-200 mr-4">
            {Object.entries(METRIC_LABELS).map(([key, info]) => (
              <button
                key={key}
                type="button"
                onClick={() => setWeeklyMetric(key)}
                className={`px-3 py-1 text-sm rounded-md transition ${weeklyMetric === key ? 'bg-emerald-100 text-emerald-700 font-bold' : 'text-black hover:bg-gray-50'}`}
              >
                {info.label}
              </button>
            ))}
          </div>
        </div>
        <WeeklyChart data={allData} dataKey={weeklyMetric} title={`So sánh ${currentMetric.label}`} unit={currentMetric.unit} />
      </section>

      <section>
        <h3 className="text-lg font-bold text-gray-700 mb-4 border-l-4 border-gray-500 pl-3">
          3. Nhật ký dữ liệu chi tiết
        </h3>
        <DataTable data={allData} loading={loading} />
      </section>

      <section>
        <h3 className="text-lg font-bold text-gray-700 mb-4 border-l-4 border-purple-500 pl-3">
          4. Dự báo nhiệt độ và độ ẩm không khí
        </h3>
        <WeatherChart data={forecastData} />
      </section>
    </div>
  );
}
