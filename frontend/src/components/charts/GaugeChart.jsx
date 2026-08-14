// Gauge nua vong tron ve bang SVG thuan de luon hien thi dung
// trong moi kich thuoc card (recharts voi radius >100% bi cat khoi khung).
const GaugeChart = ({ value, min = 0, max = 100, unit, color = '#10B981', loading = false }) => {
  const safeValue = (typeof value === 'number' && !isNaN(value)) ? value : min;
  const cleanValue = Math.min(Math.max(safeValue, min), max);
  const ratio = max > min ? (cleanValue - min) / (max - min) : 0;

  // Cung tron ban kinh 80, dai nua vong = PI * R
  const ARC_LEN = Math.PI * 80;

  return (
    <div className="w-full h-full relative flex items-end justify-center">
      <svg
        viewBox="0 0 200 112"
        preserveAspectRatio="xMidYMax meet"
        className={`w-full h-full ${loading ? 'animate-pulse' : ''}`}
      >
        {/* Ray nen */}
        <path
          d="M 20 100 A 80 80 0 0 1 180 100"
          fill="none"
          stroke="#E5E7EB"
          strokeWidth="17"
          strokeLinecap="round"
        />
        {/* Phan gia tri */}
        {!loading && (
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke={color}
            strokeWidth="17"
            strokeLinecap="round"
            strokeDasharray={ARC_LEN}
            strokeDashoffset={ARC_LEN * (1 - ratio)}
            style={{ transition: 'stroke-dashoffset 0.8s ease, stroke 0.3s ease' }}
          />
        )}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-end pb-1 pointer-events-none">
        {!loading && (
          <>
            <span className="text-3xl font-bold text-gray-800 leading-none">
              {Math.round(safeValue * 10) / 10}
              <span className="text-xl font-semibold text-gray-500 ml-1">{unit}</span>
            </span>
            <span className="text-xs text-gray-400 mt-1">
              {min} – {max}
            </span>
          </>
        )}
      </div>
    </div>
  );
};

export default GaugeChart;
