// export const convertADCToPercent = (adcVal) => {
//     const MAX_ADC = 4095;
//     let percent = 100 - ((adcVal / MAX_ADC) * 100);
//     return Math.max(0, Math.min(100, Math.round(percent)));
// };

export const mapSoilToPercent = (rawVal) => {
  const minRaw = 1500; 
  const maxRaw = 4095; 
  
  if (!rawVal) return 0;
  let percent = ((maxRaw - rawVal) / (maxRaw - minRaw)) * 100;
  
  return Math.max(0, Math.min(100, Math.round(percent)));
};

export const getTempStatus = (tmp) => {
  if (tmp < 15) return { label: 'Lạnh', color: 'blue' };
  if (tmp <= 20) return { label: 'Mát', color: 'green' };
  if (tmp <= 30) return { label: 'Lý tưởng', color: 'green' };
  if (tmp <= 35) return { label: 'Ấm', color: 'yellow' };
  return { label: 'Nóng', color: 'red' };
};

export const getHumStatus = (hum) => {
  if (hum < 40) return { label: 'Khô', color: 'yellow' };
  if (hum <= 70) return { label: 'Lý tưởng', color: 'green' };
  if (hum <= 80) return { label: 'Cao', color: 'blue' };
  return { label: 'Nguy hiểm', color: 'red' };
};

export const getSoilStatus = (percent) => {
  if (percent <= 20) return { label: 'Rất khô', color: 'red' };
  if (percent <= 40) return { label: 'Khô', color: 'yellow' };
  if (percent <= 70) return { label: 'Lý tưởng', color: 'green' };
  if (percent <= 85) return { label: 'Ướt', color: 'blue' };
  return { label: 'Ngập úng', color: 'red' };
};

export const getWaterStatus = (percent) => {
  if (percent <= 10) return { label: 'Cạn kiệt', color: 'red' };
  if (percent <= 30) return { label: 'Thấp', color: 'yellow' };
  if (percent <= 80) return { label: 'Bình thường', color: 'cyan' };
  if (percent <= 95) return { label: 'Đầy', color: 'blue' };
  return { label: 'Tràn', color: 'red' };
};

export const getLightStatus = (percent, ledOn = false) => {
  if (ledOn) return { label: 'Thiếu sáng · đèn đang bật', color: 'yellow' };
  if (percent <= 20) return { label: 'Tối', color: 'gray' };
  if (percent <= 50) return { label: 'Ánh sáng thấp', color: 'yellow' };
  if (percent <= 80) return { label: 'Đủ sáng', color: 'green' };
  return { label: 'Rất sáng', color: 'blue' };
};
