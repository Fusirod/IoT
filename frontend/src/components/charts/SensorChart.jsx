import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format } from 'date-fns';

export default function SensorChart({ 
  data, 
  dataKey, 
  color = "#10B981", 
  title, 
  unit 
}) {
  if (!data || data.length === 0) {
    return (
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 h-80 flex flex-col justify-center items-center">
        <h3 className="text-lg font-bold text-gray-800 mb-2 self-start">{title}</h3>
        <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-lg w-full bg-gray-50">
           <p className="text-gray-400 text-sm">Chưa có dữ liệu trong 24h qua</p>
        </div>
      </div>
    );
  }

  const lastValue = data[data.length - 1] ? data[data.length - 1][dataKey] : '--';

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
      <div className="flex justify-between items-center mb-4">
         <h3 className="text-lg font-bold text-gray-800">{title}</h3>
         <span className="text-2xl font-bold" style={{ color: color }}>
            {lastValue} {unit}
         </span>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={`color${dataKey}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.3} />
                <stop offset="95%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
            
            <XAxis 
              dataKey="timestamp" 
              tickFormatter={(str) => {
                  try {
                    return format(new Date(str), 'HH:mm');
                  } catch (e) { return ""; }
              }}
              stroke="#9CA3AF"
              fontSize={12}
              tickMargin={10}
            />
            
            <YAxis 
              stroke="#9CA3AF" 
              fontSize={12} 
              unit={unit} 
              // domain={['auto', 'auto']} 
            />
            
            <Tooltip 
              contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
              labelFormatter={(label) => {
                  try {
                    return format(new Date(label), 'HH:mm - dd/MM/yyyy');
                  } catch (e) { return label; }
              }}
            />
            
            <Area 
              type="monotone" 
              dataKey={dataKey} 
              stroke={color} 
              fillOpacity={1} 
              fill={`url(#color${dataKey})`} 
              strokeWidth={2}
              activeDot={{ r: 6, strokeWidth: 0 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}