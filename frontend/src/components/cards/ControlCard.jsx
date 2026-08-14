const ControlToggle = ({ isOn, onToggle, disabled, label }) => (
    <button
        type="button"
        aria-label={label}
        aria-pressed={isOn}
        onClick={() => !disabled && onToggle && onToggle(!isOn)}
        disabled={disabled}
        className={`
            relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-300 focus:outline-none
            ${isOn ? 'bg-green-500' : 'bg-gray-300'}
            ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:bg-opacity-90'}
        `}
    >
        <span className={`
                inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-300
                ${isOn ? 'translate-x-6' : 'translate-x-1'}`}
        />
    </button>
);

export default function ControlCard({
  title,
  pumpStatus = false,
  autoMode = false,
  onActivePump,
  onAutoMode,
  pumpDisabled = false,
  modeDisabled = false,
  pendingLabel = ''
}) {
  return (
    <div className="relative overflow-hidden bg-white p-5 rounded-2xl
      border border-gray-200 shadow-sm hover:shadow-md transition-shadow
      flex flex-col justify-between aspect-video w-full max-w-[650px]"
    >
      <div className='flex justify-between items-start z-10'>
        <div className='flex flex-col w-full text-center'>
          <p className='text-gray-700 font-bold uppercase tracking-wider truncate leading-tight
                        text-lg sm:text-xl md:text-2xl lg:text-3xl transition-all duration-300 mb-2'>
            {title}
          </p>
          {/* <div className="h-1 w-20 bg-gray-200 rounded-full"></div> */}
        </div>
      </div>

      <div className='flex-1 w-full flex flex-col justify-center space-y-6 px-2 lg:px-6'>

        <div className="flex items-center justify-between pb-4">
          <span className="text-gray-800 font-bold text-lg sm:text-xl md:text-2xl">
            Trạng thái bơm
          </span>

          <div className="flex items-center gap-4">
            <span className={`font-bold text-lg sm:text-xl md:text-2xl transition-colors min-w-[60px] text-right
              ${pumpStatus ? 'text-green-600' : 'text-gray-400'}`}>
              {pumpStatus ? 'BẬT' : 'TẮT'}
            </span>
            <ControlToggle
              isOn={pumpStatus}
              onToggle={onActivePump}
              disabled={autoMode || pumpDisabled}
              label="Bật hoặc tắt máy bơm"
            />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-gray-800 font-bold text-lg sm:text-xl md:text-2xl">
            Chế độ hoạt động
          </span>

          <div className="flex items-center gap-4">
            <span className={`font-bold text-lg sm:text-xl md:text-2xl transition-colors min-w-[80px] text-right
              ${autoMode ? 'text-blue-600' : 'text-gray-400'}`}>
              {autoMode ? 'Auto' : 'Manual'}
            </span>
            <ControlToggle
              isOn={autoMode}
              onToggle={onAutoMode}
              disabled={modeDisabled}
              label="Bật hoặc tắt chế độ tự động"
            />
          </div>
        </div>
      </div>

      <div className="text-xs sm:text-sm text-gray-400 italic text-center">
        {pendingLabel || (autoMode
          ? "Hệ thống đang tự động điều khiển dựa trên cảm biến"
          : "Bạn đang điều khiển thủ công")}
      </div>

    </div>
  );
}
