import { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { FaTemperatureHigh, FaTint, FaWater, FaCloud } from 'react-icons/fa';
import { formatDistanceToNow, isValid } from 'date-fns';
import { vi } from 'date-fns/locale';

import StatCard from '../components/cards/StatCard';
import ControlCard from '../components/cards/ControlCard';
import FastInfoCard from '../components/cards/FastInfoCard';
import StatusBadge from '../components/common/StatusBadge';
import { connectToMQTT } from '../services/mqttService';
import { getHumStatus, getSoilStatus, getTempStatus, getWaterStatus } from '../utils/sensorUtils';

const TANK_HEIGHT = 100;

export default function Dashboard() {
  const [sensorData, setSensorData] = useState({
    temp: null,
    hum: null,
    soil: null,
    water: null
  });

  const [lastUpdated, setLastUpdated] = useState(null);
  const [pumpStatus, setPumpStatus] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [isAutoMode, setIsAutoMode] = useState(false);
  const [pumpRuntime, setPumpRuntime] = useState(0);
  const [lastRun, setLastRun] = useState(null);

  const fetchLatestData = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/sensors/latest');
      const data = res.data;

      if (data) {
        setSensorData({
          temp: data.temperature,
          hum: data.humidity,
          soil: data.soilMoisture,
          water: data.waterDistance
        });

        setPumpStatus(data.pumpState);
        setPumpRuntime(data.pumpRuntime || 0);

        const dataTime = new Date(data.createdAt);
        setLastUpdated(dataTime);

        if (!data.pumpState) {
          setLastRun(dataTime);
        }
      }
    } catch (err) {
      console.error("Lỗi khi tải dữ liệu ban đầu:", err);
    }
  }

  useEffect(() => {
    let interval = null;
    if (pumpStatus) {
      interval = setInterval(() => {
        setPumpRuntime(prev => prev + 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }

    return () => clearInterval(interval);
  }, [pumpStatus]);

  const handleTogglePump = async (newState) => {
    if (isAutoMode) return;
    setPumpStatus(newState);
    console.log(`[Manual] Pump set to: ${newState ? 'ON' : 'OFF'}`);

    try {
      await axios.post('http://localhost:5000/api/devices/control', {
        device: 'pump',
        status: newState ? 'ON' : 'OFF',
      });
    } catch (err) {
      console.error("Lỗi gửi lệnh điều khiển bơm:", err);
      setPumpStatus(!newState);
    }
  }

  const handleToggleMode = async (newMode) => {
    setIsAutoMode(newMode);
    if (newMode === true)
      setPumpStatus(false)
    console.log(`[System] Mode set to: ${newMode ? 'AUTO' : 'MANUAL'}`);

    try {
      await axios.post('http://localhost:5000/api/devices/control', {
        device: 'auto',
        status: newMode ? 'ON' : 'OFF',
      });
    } catch (err) {
      console.error("Lỗi đổi chế độ:", err);
      setIsAutoMode(!newMode);
    }
  }

  useEffect(() => {
    fetchLatestData();

    const handleNewMessage = (message) => {
      try {
        const parsed = JSON.parse(message);

        setLastUpdated(new Date());

        setSensorData({
          temp: parsed.temp !== undefined ? parsed.temp : 0,
          hum: parsed.hum !== undefined ? parsed.hum : 0,
          soil: parsed.soil !== undefined ? parsed.soil : 0,
          water: parsed.water !== undefined ? parsed.water : 0
        });

        if (parsed.pump !== undefined) {
          const newPumpStatus = parsed.pump === 1;

          setPumpStatus(prevStatus => {
            if (prevStatus === true && newPumpStatus === false)
              setLastRun(new Date());
            return newPumpStatus;
          });
        }

        if (parsed.auto !== undefined) {
          setIsAutoMode(parsed.auto === 1);
        }

        if (parsed.runtime !== undefined) {
          const totalTime = parseInt(parsed.runtime, 10);
          setPumpRuntime(prev => (totalTime > prev ? totalTime : prev));
        }

      } catch (err) {
        console.error("Lỗi JSON:", err);
      }
    };

    const client = connectToMQTT(handleNewMessage);

    if (client) {
      client.on('connect', () => setConnectionStatus('connected'));
      client.on('offline', () => setConnectionStatus('disconnected'));
    }

    return () => {
      if (client) client.end();
    };
  }, []);

  const isLoading = sensorData.temp === null;
  const tempStatus = isLoading ? { label: '...', color: 'gray' } : getTempStatus(sensorData.temp);
  const humStatus = isLoading ? { label: '...', color: 'gray' } : getHumStatus(sensorData.hum);
  const soilStatus = isLoading ? { label: '...', color: 'gray' } : getSoilStatus(sensorData.soil);

  const calculateWaterPercent = (dist) => {
    if (dist > TANK_HEIGHT) return 0;
    const waterLevel = TANK_HEIGHT - dist;
    const percent = (waterLevel / TANK_HEIGHT) * 100;
    return Math.max(0, Math.min(100, percent));
  };
  const waterPercent = isLoading ? 0 : calculateWaterPercent(sensorData.water);
  const waterStatusInfo = isLoading ? { label: '...', color: 'gray' } : getWaterStatus(waterPercent);

  const PUMP_WATTAGE = 50;

  const formatDuration = (seconds) => {
    if (!seconds)
      return "0 giây";
    if (seconds < 60)
      return `${seconds} giây`;
    const mins = Math.floor(seconds / 60);
    const remains = seconds % 60;
    if (remains === 0)
      return `${mins} phút`;
    return `${mins} phút ${remains} giây`;
  }

  const calculateConsumption = (seconds) => {
    const hours = seconds / 3600;
    const wh = hours * PUMP_WATTAGE;
    return `${wh.toFixed(2)} wh`;
  }

  let lastRunText = "Chưa có dữ liệu";
  if (pumpStatus)
    lastRunText = "Đang hoạt động"
  else if (lastRun) {
    lastRunText = formatDistanceToNow(lastRun, {
      addSuffix: true,
      locale: vi
    });
  }

  return (
    <div className="space-y-8 p-6 bg-gray-50 min-h-screen">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Dashboard</h2>
          {lastUpdated && (
            <p className="text-xs text-gray-500 mt-1">
              Cập nhật: {(() => {
                const dateObj = new Date(lastUpdated);
                if (isValid(dateObj)) {
                  return formatDistanceToNow(dateObj, { addSuffix: true, locale: vi });
                }
                return "Đang cập nhật...";
              })()}
            </p>
          )}
        </div>
        <StatusBadge status={connectionStatus} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 justify-items-center">
        <StatCard
          title="Nhiệt độ"
          status={tempStatus.label}
          color={tempStatus.color}
          value={sensorData.temp}
          unit="°C"
          min={0}
          max={50}
          icon={FaTemperatureHigh}
          loading={isLoading}
        />
        <StatCard
          title="Độ ẩm không khí"
          status={humStatus.label}
          color={humStatus.color}
          value={sensorData.hum || 0}
          unit="%"
          min={0}
          max={100}
          icon={FaCloud}
          loading={isLoading}
        />
        <StatCard
          title="Độ ẩm đất"
          status={soilStatus.label}
          color={soilStatus.color}
          value={sensorData.soil || 0}
          unit="%"
          min={0}
          max={100}
          icon={FaTint}
          loading={isLoading}
        />
        <StatCard
          title="Mực nước bể chứa"
          status={waterStatusInfo.label}
          color={waterStatusInfo.color}
          value={waterPercent}
          unit="%"
          min={0}
          max={100}
          type="tank"
          icon={FaWater}
          loading={isLoading}
        />
      </div>

      <div className="space-y-4">
        <h3 className="text-2xl font-bold text-gray-800">Điều khiển thiết bị</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 justify-items-center md:justify-items-stretch">
          <div className="w-full flex justify-center md:justify-start">
            <ControlCard
              title="Máy bơm nước"
              pumpStatus={pumpStatus}
              autoMode={isAutoMode}
              onActivePump={handleTogglePump}
              onAutoMode={handleToggleMode}
              loading={false}
            />
          </div>

          <div className="w-full flex justify-center md:justify-end">
            <FastInfoCard
              lastRun={lastRunText}
              totalDuration={formatDuration(pumpRuntime)}
              consumption={calculateConsumption(pumpRuntime)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}