import React from 'react';
import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';

// 1. IMPORT CÁC HÀM HELPER (Nhớ dùng dấu ngoặc nhọn { })

import { 
  getTempStatus, 
  getHumStatus, 
} from '../../utils/sensorUtils';

// Component Tooltip Tùy Chỉnh (Hiển thị chi tiết trạng thái)
const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    // Lấy dữ liệu từ payload của Recharts
    // payload[0] thường là phần tử đầu tiên (Temperature), payload[1] là Humidity... tùy thứ tự vẽ
    const dataItem = payload[0].payload; 

    // Sử dụng lại các hàm helper để lấy trạng thái và màu sắc
    const tempInfo = getTempStatus(dataItem.temperature);
    const humInfo = getHumStatus(dataItem.humidity);

    return (
      <div className="bg-white p-3 border border-gray-200 rounded shadow-lg text-sm">
        <p className="font-bold text-gray-700 mb-2 border-b pb-1">⏱ {label}</p>
        
        {/* Nhiệt độ */}
        <div className="flex items-center gap-2 mb-1">
          <span className="w-3 h-3 rounded-full bg-red-500"></span>
          <span className="text-gray-600">Nhiệt độ:</span>
          <span className="font-bold">{dataItem.temperature}°C</span>
          <span style={{ color: tempInfo.color, fontWeight: 'bold', fontSize: '11px' }}>
             ({tempInfo.label})
          </span>
        </div>

        {/* Độ ẩm KK */}
        <div className="flex items-center gap-2 mb-1">
          <span className="w-3 h-3 rounded-full bg-blue-500"></span>
          <span className="text-gray-600">Độ ẩm:</span>
          <span className="font-bold">{dataItem.humidity}%</span>
          <span style={{ color: humInfo.color, fontWeight: 'bold', fontSize: '11px' }}>
             ({humInfo.label})
          </span>
        </div>

      </div>
    );
  }
  return null;
};

const WeatherChart = ({ data }) => {
  if (!data || data.length === 0) return <p className="text-center text-gray-500">Chưa có dữ liệu dự báo.</p>;

  // 2. XỬ LÝ DỮ LIỆU TRƯỚC KHI VẼ
  const chartData = data.map(item => ({
    ...item,
    timeLabel: `${item.hour}:00`
  }));

  return (
    <div className="h-[400px] w-full bg-white p-4 rounded-xl shadow-sm border border-gray-100">
      <div className="flex justify-between items-center mb-4 px-2">
        <h3 className="font-bold text-gray-700 text-lg">
          Biểu đồ dự báo ngày mai
        </h3>
      </div>
      
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={chartData} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
          
          <XAxis 
            dataKey="timeLabel" 
            scale="point" 
            padding={{ left: 20, right: 20 }} 
            tick={{ fontSize: 12, fill: '#6b7280' }}
            axisLine={false}
            tickLine={false}
          />

          {/* TRỤC TRÁI: NHIỆT ĐỘ (°C) */}
          <YAxis 
            yAxisId="left"
            orientation="left" 
            stroke="#ef4444" 
            label={{ value: '°C', position: 'insideTopLeft', dy: -10, fill: '#ef4444', fontSize: 12 }}
            tick={{ fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            domain={['auto', 'auto']}
          />

          {/* TRỤC PHẢI: PHẦN TRĂM (%) */}
          <YAxis 
            yAxisId="right"
            orientation="right" 
            stroke="#3b82f6" 
            label={{ value: '%', position: 'insideTopRight', dy: -10, fill: '#3b82f6', fontSize: 12 }}
            tick={{ fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            domain={[0, 100]}
          />

          {/* Sử dụng Custom Tooltip đã viết ở trên */}
          <Tooltip content={<CustomTooltip />} />
          
          <Legend wrapperStyle={{ paddingTop: '10px' }} />

          {/* LAYER 1: VÙNG ĐỘ ẨM KHÔNG KHÍ (Màu xanh dương nhạt) */}
          <Area
            yAxisId="right"
            type="monotone"
            dataKey="humidity"
            name="Độ ẩm KK (%)"
            fill="#dbeafe" 
            stroke="#3b82f6"
            strokeWidth={2}
            fillOpacity={0.6}
          />

          {/* LAYER 2: ĐƯỜNG NHIỆT ĐỘ (Màu đỏ) */}
          <Line
            yAxisId="left"
            type="monotone"
            dataKey="temperature"
            name="Nhiệt độ (°C)"
            stroke="#ef4444"
            strokeWidth={3}
            dot={false}
            activeDot={{ r: 6, strokeWidth: 0 }}
          />

        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};

export default WeatherChart;