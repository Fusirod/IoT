import { FaClock, FaHistory, FaBolt } from 'react-icons/fa';

export default function FastInfoCard({ 
  lastRun = "---", 
  totalDuration = "0 phút", 
  consumption = "0 Wh" 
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
            Thông tin nhanh
          </p>
        </div>
      </div>

      <div className='flex-1 w-full flex flex-col justify-center space-y-4 px-2 lg:px-6'>

        <div className="flex items-center justify-between pb-2">
          <div className="flex items-center gap-3">
             <div className="p-2 bg-blue-50 text-blue-500 rounded-full hidden sm:block">
                <FaHistory className="w-4 h-4 sm:w-5 sm:h-5"/>
             </div>
        
             <span className="text-gray-800 font-bold text-lg sm:text-xl md:text-2xl">
                Lần chạy cuối
             </span>
          </div>
          <span className="font-bold text-lg sm:text-xl md:text-2xl text-gray-900 text-right">
            {lastRun}
          </span>
        </div>

        <div className="flex items-center justify-between pb-2">
          <div className="flex items-center gap-3">
             <div className="p-2 bg-yellow-50 text-yellow-500 rounded-full hidden sm:block">
                <FaClock className="w-4 h-4 sm:w-5 sm:h-5"/>
             </div>
             <span className="text-gray-800 font-bold text-lg sm:text-xl md:text-2xl">
                Tổng thời gian
             </span>
          </div>
          <span className="font-bold text-lg sm:text-xl md:text-2xl text-gray-900 text-right">
            {totalDuration}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
             <div className="p-2 bg-orange-50 text-orange-500 rounded-full hidden sm:block">
                <FaBolt className="w-4 h-4 sm:w-5 sm:h-5"/> 
             </div>
             <span className="text-gray-800 font-bold text-lg sm:text-xl md:text-2xl">
                Điện năng
             </span>
          </div>
          <span className="font-bold text-lg sm:text-xl md:text-2xl text-orange-600 text-right">
            {consumption}
          </span>
        </div>

      </div>

      <div className="mt-2 text-xs sm:text-sm text-gray-400 italic text-center">
        * Ước tính dựa trên công suất danh định
      </div>
    </div>
  );
}