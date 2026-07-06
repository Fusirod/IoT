import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';

const GaugeChart = ({ value, min = 0, max = 100, unit, color = '#10B981', loading=false }) => {
  const displayValue = loading ? min : value;
  const safeValue = (typeof displayValue === 'number' && !isNaN(displayValue)) ? displayValue : min;
  const cleanValue = Math.min(Math.max(value, min), max);
  
  const data = [
    { name: 'value', value: cleanValue - min },
    { name: 'rest', value: max - cleanValue },
  ];

  const cx = "50%";
  const cy = "90%"; 
  const iR = "130%";   
  const oR = "160%";   

  return (
    <div className="w-full h-full relative flex flex-col justify-end items-center">
      <ResponsiveContainer width="100%" height="100%" minHeight={100}>
        <PieChart>
          <Pie
            dataKey="value"
            startAngle={180}
            endAngle={0}
            data={data}
            cx={cx}
            cy={cy}
            innerRadius={iR}
            outerRadius={oR}
            stroke="none"
            isAnimationActive={true}
          >
            <Cell fill={color} />
            <Cell fill="#E5E7EB" />
          </Pie>
        </PieChart>
      </ResponsiveContainer>

      <div className="absolute inset-0 flex flex-col items-center justify-center pt-8 pointer-events-none">
        {!loading && (
          <>
            <span className="text-3xl font-bold text-gray-800 leading-none">
              {safeValue}
              <span className="text-2xl font-[600] text-gray-800 ml-1">{unit}</span>
            </span>
            <span className="text-[16px] text-gray-400 mt-1">
              {min} - {max}
            </span>
          </>
        )}
      </div>
    </div>
  );
};

export default GaugeChart;