import { useState, useEffect } from 'react';
import { FaSyncAlt, FaChartLine } from 'react-icons/fa';
import { subHours, isAfter } from 'date-fns'; 
import axios from 'axios';

import SensorChart from '../components/charts/SensorChart';
import WeeklyChart from '../components/charts/WeeklyChart'; 
import DataTable from '../components/tables/DataTable';
import WeatherChart from '../components/charts/WeatherChart';
// import { convertADCToPercent } from '../utils/sensorUtils';

const TANK_HEIGHT = 100;

const METRIC_LABELS = {
  temp: { label: 'Nhiệt độ', unit: '°C' },
  hum:  { label: 'Độ ẩm không khí', unit: '%' },
  soil: { label: 'Độ ẩm đất', unit: '%' },
};

export default function History() {
  const [allData, setAllData] = useState([]);     
  const [chartData24h, setChartData24h] = useState([]); 
  const [loading, setLoading] = useState(false);
  const [weeklyMetric, setWeeklyMetric] = useState('temp'); 
  const [forecastData, setForecastData] = useState([]);
  const formatSensorData = (sensorData) => {
    return sensorData.map(item => {
      let waterPercent = 0;
      if (item.waterDistance !== undefined) {
         const waterlv = TANK_HEIGHT - item.waterDistance;
         waterPercent = Math.max(0, Math.min(100, Math.round((waterlv / TANK_HEIGHT) * 100)));
      }

      // const soilRaw = item.soilMoisture !== undefined ? item.soilMoisture : 0;
      // const soilPercent = convertADCToPercent(soilRaw);

      return {
        timestamp: item.createdAt,
        temp: item.temperature, 
        hum: item.humidity,     
        soil: item.soilMoisture,      
        waterlevel: waterPercent, 
      
        _rawWater: item.waterDistance
      };
    });
  };

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const res = await axios.get('http://localhost:5000/api/sensors/history');

      const sensorData = res.data; 
      const formattedData = formatSensorData(sensorData).reverse();

      setAllData(formattedData); 

      if (formattedData.length > 0) {
        const twentyFourHoursAgo = subHours(new Date(), 24);
        const recentData = formattedData.filter(item => 
            isAfter(new Date(item.timestamp), twentyFourHoursAgo)
        );
        setChartData24h(recentData);
      } else {
        setChartData24h([]);
      }

    } catch (err) {
      console.error("Lỗi khi tải dữ liệu lịch sử:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchForecast = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/predict/tomorrow');
      console.log("Dữ liệu dự báo nhận được:", res.data.forecast);
      if(res.data && res.data.forecast) {
          setForecastData(res.data.forecast);
      }
    } catch (err) {
      console.error("Lỗi khi tải dữ liệu dự báo:", err);
    }
  };
  useEffect(() => {
    fetchHistory();
    fetchForecast();
  }, []);

  const currentMetric = METRIC_LABELS[weeklyMetric] || { label: '', unit: '' };

  return (
    <div className="space-y-10 pb-10">
      
      <div className="flex justify-between items-center bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
        <div>
          <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <FaChartLine className="text-emerald-600" />
            Giám sát dữ liệu
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Phân tích chi tiết dữ liệu cảm biến
          </p>
        </div>
        <button onClick={fetchHistory} className={`p-2.5 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 transition ${loading ? 'animate-spin' : ''}`}>
          <FaSyncAlt />
        </button>
      </div>

      <div>
        <h3 className="text-lg font-bold text-gray-700 mb-4 border-l-4 border-emerald-500 pl-3">
          1. Diễn biến trong 24 giờ qua
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SensorChart 
            title="Nhiệt độ" 
            data={chartData24h} 
            dataKey="temp" 
            unit="°C" 
            color="#EF4444"
          />
          <SensorChart 
            title="Độ ẩm không khí" 
            data={chartData24h} 
            dataKey="hum" 
            unit="%" 
            color="#10B981"
          />
          <SensorChart 
            title="Độ ẩm Đất" 
            data={chartData24h} 
            dataKey="soil" 
            unit="%" 
            color="#3B82F6"
          />
          <SensorChart 
            title="Mực nước (24h)" 
            data={chartData24h} 
            dataKey="waterlevel" 
            unit="%" 
            color="#06b6d4"
          />
        </div>
      </div>

      <div>
        <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-bold text-gray-700 border-l-4 border-blue-500 pl-3">
            2. Tổng hợp dữ liệu (4 Tuần)
            </h3>
            
            <div className="flex bg-white rounded-lg p-1 border border-gray-200 mr-4">
                <button onClick={() => setWeeklyMetric('temp')} className={`px-3 py-1 text-sm rounded-md transition ${weeklyMetric === 'temp' ? 'bg-red-100 text-red-600 font-bold' : 'text-black hover:bg-gray-50'}`}>Nhiệt độ</button>
                <button onClick={() => setWeeklyMetric('hum')} className={`px-3 py-1 text-sm rounded-md transition ${weeklyMetric === 'hum' ? 'bg-green-100 text-green-600 font-bold' : 'text-black hover:bg-gray-50'}`}>Độ ẩm không khí</button>
                <button onClick={() => setWeeklyMetric('soil')} className={`px-3 py-1 text-sm rounded-md transition ${weeklyMetric === 'soil' ? 'bg-blue-100 text-blue-600 font-bold' : 'text-black hover:bg-gray-50'}`}>Độ ẩm Đất</button>
            </div>
        </div>
        
        <WeeklyChart 
            data={allData}
            dataKey={weeklyMetric} 
            title={`So sánh ${currentMetric.label}`}
            unit={currentMetric.unit}
        />
      </div>

      <div>
        <h3 className="text-lg font-bold text-gray-700 mb-4 border-l-4 border-gray-500 pl-3">
          3. Nhật ký dữ liệu chi tiết
        </h3>
        <DataTable data={allData} loading={loading} />
      </div>

      <div>
        <h3 className="text-lg font-bold text-gray-700 mb-4 border-l-4 border-purple-500 pl-3">
           4. Dự báo thông tin (nhiệt độ, độ ẩm không khí)
        </h3>
        <WeatherChart data={forecastData} />
      </div>

    </div>
  );
}