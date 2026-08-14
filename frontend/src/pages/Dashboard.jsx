import { useCallback, useEffect, useRef, useState } from 'react';
import { FaCloud, FaSun, FaTemperatureHigh, FaTint, FaWater } from 'react-icons/fa';
import { formatDistanceToNow, isValid } from 'date-fns';
import { vi } from 'date-fns/locale';
import { toast } from 'react-toastify';

import StatCard from '../components/cards/StatCard';
import ControlCard from '../components/cards/ControlCard';
import FastInfoCard from '../components/cards/FastInfoCard';
import StatusBadge from '../components/common/StatusBadge';
import apiClient from '../services/apiClient';
import {
  getHumStatus,
  getLightStatus,
  getSoilStatus,
  getTempStatus,
  getWaterStatus,
} from '../utils/sensorUtils';

const POLL_INTERVAL_MS = 2000;
const PUMP_WATTAGE = 50;

const INITIAL_SENSOR_DATA = {
  temp: null,
  hum: null,
  dhtValid: false,
  soil: null,
  soilValid: false,
  waterPercent: null,
  waterLevel: null,
  waterValid: false,
  lightPercent: null,
  ledOn: false,
  lowWater: true,
};

const formatDuration = (seconds) => {
  const safeSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
  if (safeSeconds < 60) return `${safeSeconds} giây`;
  const mins = Math.floor(safeSeconds / 60);
  const remains = safeSeconds % 60;
  return remains === 0 ? `${mins} phút` : `${mins} phút ${remains} giây`;
};

export default function Dashboard() {
  const [sensorData, setSensorData] = useState(INITIAL_SENSOR_DATA);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [pumpStatus, setPumpStatus] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [isAutoMode, setIsAutoMode] = useState(true);
  const [pumpRuntime, setPumpRuntime] = useState(0);
  const [lastRun, setLastRun] = useState(null);
  const [pendingDevice, setPendingDevice] = useState(null);
  const previousLowWater = useRef(null);

  const fetchLatestData = useCallback(async () => {
    try {
      const { data } = await apiClient.get('/api/sensors/latest');
      if (!data) {
        setConnectionStatus('disconnected');
        return;
      }

      const waterValid = data.waterSensorValid ?? false;
      const lowWater = data.lowWater ?? !waterValid;
      setSensorData({
        temp: data.temperature,
        hum: data.humidity,
        dhtValid: data.dhtSensorValid ?? true,
        soil: data.soilMoisture,
        soilValid: data.soilSensorValid ?? true,
        waterPercent: data.waterPercent ?? 0,
        waterLevel: data.waterLevel ?? 0,
        waterValid,
        lightPercent: data.lightPercent ?? 0,
        ledOn: Boolean(data.ledState),
        lowWater,
      });
      setPumpStatus(Boolean(data.pumpState));
      setIsAutoMode(data.autoMode ?? true);
      setPumpRuntime(data.pumpRuntime || 0);
      setLastUpdated(new Date(data.receivedAt || data.createdAt));
      setLastRun(data.lastPumpOffAt ? new Date(data.lastPumpOffAt) : null);
      setConnectionStatus(data.deviceOnline ? 'connected' : 'disconnected');

      if (lowWater && previousLowWater.current === false) {
        toast.warning(waterValid
          ? 'Mực nước dưới 4 cm — máy bơm đã bị khóa an toàn.'
          : 'Mất tín hiệu cảm biến nước — máy bơm đã bị khóa an toàn.');
      }
      previousLowWater.current = lowWater;
    } catch (err) {
      setConnectionStatus('disconnected');
      console.error('Lỗi khi tải dữ liệu realtime:', err.message);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      if (active) await fetchLatestData();
    };
    void poll();
    const interval = window.setInterval(poll, POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [fetchLatestData]);

  const sendControlCommand = async (device, enabled) => {
    setPendingDevice(device);
    try {
      const response = await apiClient.post('/api/devices/control', {
        device,
        status: enabled ? 'ON' : 'OFF',
      });

      if (response.status === 202) toast.info(response.data.message);
      else toast.success(response.data.message);
      await fetchLatestData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Không gửi được lệnh tới ESP32');
    } finally {
      setPendingDevice(null);
    }
  };

  const isLoading = sensorData.temp === null;
  const tempStatus = isLoading
    ? { label: '...', color: 'gray' }
    : !sensorData.dhtValid ? { label: 'Lỗi cảm biến', color: 'red' } : getTempStatus(sensorData.temp);
  const humStatus = isLoading
    ? { label: '...', color: 'gray' }
    : !sensorData.dhtValid ? { label: 'Lỗi cảm biến', color: 'red' } : getHumStatus(sensorData.hum);
  const soilStatus = isLoading
    ? { label: '...', color: 'gray' }
    : !sensorData.soilValid
      ? { label: 'Lỗi cảm biến', color: 'red' }
      : getSoilStatus(sensorData.soil);
  const waterStatus = isLoading
    ? { label: '...', color: 'gray' }
    : !sensorData.waterValid
      ? { label: 'Lỗi cảm biến', color: 'red' }
      : getWaterStatus(sensorData.waterPercent);
  const lightStatus = isLoading
    ? { label: '...', color: 'gray' }
    : getLightStatus(sensorData.lightPercent, sensorData.ledOn);

  let lastRunText = 'Chưa có dữ liệu';
  if (pumpStatus) lastRunText = 'Đang hoạt động';
  else if (lastRun && isValid(lastRun)) {
    lastRunText = formatDistanceToNow(lastRun, { addSuffix: true, locale: vi });
  }

  const consumptionWh = ((pumpRuntime / 3600) * PUMP_WATTAGE).toFixed(2);
  const controlsOffline = connectionStatus !== 'connected';

  return (
    <div className="space-y-8 p-6 bg-gray-50 min-h-screen">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Dashboard</h2>
          {lastUpdated && isValid(lastUpdated) && (
            <p className="text-xs text-gray-500 mt-1">
              Cập nhật {formatDistanceToNow(lastUpdated, { addSuffix: true, locale: vi })}
            </p>
          )}
        </div>
        <StatusBadge status={connectionStatus} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 justify-items-center">
        <StatCard title="Nhiệt độ" status={tempStatus.label} color={tempStatus.color} value={sensorData.temp} unit="°C" min={0} max={50} icon={FaTemperatureHigh} loading={isLoading} />
        <StatCard title="Độ ẩm không khí" status={humStatus.label} color={humStatus.color} value={sensorData.hum ?? 0} unit="%" icon={FaCloud} loading={isLoading} />
        <StatCard title="Độ ẩm đất" status={soilStatus.label} color={soilStatus.color} value={sensorData.soil ?? 0} unit="%" icon={FaTint} loading={isLoading} />
        <StatCard title="Mực nước bể chứa" status={waterStatus.label} color={waterStatus.color} value={sensorData.waterPercent ?? 0} unit="%" type="tank" icon={FaWater} loading={isLoading} />
        <StatCard title={`Ánh sáng · Đèn ${sensorData.ledOn ? 'BẬT' : 'TẮT'}`} status={lightStatus.label} color={lightStatus.color} value={sensorData.lightPercent ?? 0} unit="%" icon={FaSun} loading={isLoading} />
      </div>

      <div className="space-y-4">
        <h3 className="text-2xl font-bold text-gray-800">Điều khiển thiết bị</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 justify-items-center md:justify-items-stretch">
          <ControlCard
            title="Máy bơm nước"
            pumpStatus={pumpStatus}
            autoMode={isAutoMode}
            onActivePump={(enabled) => sendControlCommand('pump', enabled)}
            onAutoMode={(enabled) => sendControlCommand('auto', enabled)}
            pumpDisabled={controlsOffline || Boolean(pendingDevice) || sensorData.lowWater}
            modeDisabled={controlsOffline || Boolean(pendingDevice)}
            pendingLabel={pendingDevice ? 'Đang chờ ESP32 xác nhận...' : ''}
          />
          <FastInfoCard
            lastRun={lastRunText}
            totalDuration={formatDuration(pumpRuntime)}
            consumption={`${consumptionWh} Wh`}
          />
        </div>
      </div>
    </div>
  );
}
