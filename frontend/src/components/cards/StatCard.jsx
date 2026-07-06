import GaugeChart from '../charts/GaugeChart';
import WaterChart from '../charts/WaterChart';

const CHART_COLORS = {
  red: '#EF4444',    
  blue: '#3B82F6',   
  yellow: '#EAB308', 
  green: '#10B981', 
  gray: '#6B7280',
  cyan: '#06b6d4',
};

const VARIANTS = {
  red: 'border-red-500 text-red-600 bg-red-50',
  blue: 'border-blue-500 text-blue-600 bg-blue-50',
  yellow: 'border-yellow-500 text-yellow-600 bg-yellow-50',
  green: 'border-green-500 text-green-600 bg-green-50',
  gray: 'border-gray-500 text-gray-600 bg-gray-50',
  cyan: 'border-cyan-500 text-cyan-600 bg-cyan-50',
};

export default function StatCard({ 
  title, 
  status, 
  value, 
  unit, 
  icon: Icon, 
  min = 0, 
  max = 100, 
  color = 'blue', 
  loading = false,
  type = 'gauge'
}) {
  const variantClass = VARIANTS[color] || VARIANTS.blue;
  const chartColor = CHART_COLORS[color] || CHART_COLORS.blue;
  const contentColors = variantClass.split(' ').slice(1).join(' ');

  return (
    <div className={`
      relative overflow-hidden
      bg-white p-5 rounded-2xl border-l-4 transition hover:shadow-md
      flex flex-col justify-between
      aspect-video w-full max-w-[650px]
      ${variantClass.split(' ')[0]}
    `}>
      <div className='flex justify-between items-start z-10'>
        <div className='flex flex-col max-w-[85%]'>
          <p className='text-gray-700 font-bold uppercase tracking-wider truncate pr-2 leading-tight
                        text-lg sm:text-xl md:text-2xl lg:text-3xl transition-all duration-300'>
            {title}
          </p>

          {status && (
            <p className={`font-semibold mt-1 leading-none ${contentColors.split(' ')[0]}
                           text-base sm:text-lg md:text-xl lg:text-2xl transition-all duration-300`}>
              {status}
            </p>
          )}
        </div>

        {Icon && (
          <div className="rounded-full bg-teal-50 text-teal-600 flex items-center justify-center
                          p-2 w-10 h-10 md:w-14 md:h-14 transition-all duration-300">
            <Icon className="w-full h-full p-1" />
          </div>
        )}
      </div>

      <div className='flex-1 mt-2 w-full flex items-end justify-center relative'>
        <div className='w-full h-full absolute inset-0'>
          
          {type === "tank" ? (
            <WaterChart 
              value={value}
              unit={unit}
              min={min}
              max={max}
              loading={loading}
             />
          ) : (
            <GaugeChart 
              value={value} 
              unit={unit} 
              min={min} 
              max={max} 
              color={chartColor}
              loading={loading}
            />
          )}
        </div>
      </div>
    </div>
  );
}