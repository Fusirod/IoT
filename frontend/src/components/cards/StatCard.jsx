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
      bg-white p-5 rounded-2xl border border-gray-100 border-l-4 shadow-sm
      transition hover:shadow-md
      flex flex-col w-full max-w-[650px]
      ${variantClass.split(' ')[0]}
    `}>
      <div className='flex justify-between items-start z-10'>
        <div className='flex flex-col gap-1.5 max-w-[85%]'>
          <p className='text-gray-600 font-bold uppercase tracking-wider truncate pr-2 leading-tight text-sm md:text-base'>
            {title}
          </p>

          {status && (
            <span className={`self-start inline-flex items-center px-2.5 py-0.5 rounded-full
                              text-xs md:text-sm font-semibold ${contentColors}`}>
              {status}
            </span>
          )}
        </div>

        {Icon && (
          <div className="rounded-full bg-teal-50 text-teal-600 flex items-center justify-center
                          p-2 w-10 h-10 md:w-12 md:h-12">
            <Icon className="w-full h-full p-1" />
          </div>
        )}
      </div>

      <div className='mt-3 w-full h-32 md:h-36 flex items-end justify-center relative'>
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