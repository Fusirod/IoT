const WaterChart = ({ value, min = 0, max = 100, unit = '%', loading = false }) => {
  const displayValue = loading ? min : value;
  const safeValue = (typeof displayValue === 'number' && !isNaN(displayValue)) ? displayValue : min;
  const cleanPercent = Math.min(Math.max(safeValue, min), max); 

  const WATER_COLOR = '#06b6d4';

  return (
    <div className="w-full h-full relative flex items-end justify-center pb-2">
      <div className="relative w-24 h-[90%] bg-gray-100 rounded-b-xl rounded-t-md border-2 border-gray-200 overflow-hidden">
        
        <div className="absolute top-1/4 w-full border-t border-gray-300 opacity-50"></div>
        <div className="absolute top-2/4 w-full border-t border-gray-300 opacity-50"></div>
        <div className="absolute top-3/4 w-full border-t border-gray-300 opacity-50"></div>

        <div 
          className="absolute bottom-0 w-full transition-all duration-1000 ease-in-out opacity-90"
          style={{ 
            height: `${cleanPercent}%`,
            backgroundColor: WATER_COLOR
          }}
        >
          <div className="w-full h-1 bg-white opacity-30 absolute top-0"></div>
        </div>

        {!loading && (
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <span className={`text-xl font-bold ${cleanPercent > 50 ? 'text-white' : 'text-gray-600'} drop-shadow-sm`}>
              {Math.round(cleanPercent)}
              <span className="text-xs ml-0.5">{unit}</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default WaterChart;