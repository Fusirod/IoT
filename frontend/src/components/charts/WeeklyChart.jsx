import { useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { differenceInCalendarWeeks, getDay } from 'date-fns';

export default function WeeklyChart({ 
  data = [], 
  dataKey = "temp", 
  title, 
  unit 
}) {
  const processedData = useMemo(() => {
    if (!data || data.length === 0) return [];

    const now = new Date();
    const daysTemplate = [
      { name: "Thứ 2" }, { name: "Thứ 3" }, { name: "Thứ 4" }, 
      { name: "Thứ 5" }, { name: "Thứ 6" }, { name: "Thứ 7" }, { name: "CN" }
    ];

    const buckets = Array.from({ length: 7 }, () => ({
      week1: { sum: 0, count: 0 }, 
      week2: { sum: 0, count: 0 }, 
      week3: { sum: 0, count: 0 }, 
      week4: { sum: 0, count: 0 }, 
    }));

    data.forEach(item => {
      if (item[dataKey] === undefined || item.timestamp === undefined) return;

      const date = new Date(item.timestamp);
      const diffWeeks = differenceInCalendarWeeks(now, date, { weekStartsOn: 1 });

      if (diffWeeks >= 0 && diffWeeks <= 3) {
        const dayOfWeek = getDay(date);
        const arrayIndex = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
        const weekKey = `week${4 - diffWeeks}`;
        buckets[arrayIndex][weekKey].sum += item[dataKey];
        buckets[arrayIndex][weekKey].count += 1;
      }
    });

    return daysTemplate.map((day, index) => {
      const bucket = buckets[index];
      return {
        name: day.name,
        week1: bucket.week1.count > 0 ? parseFloat((bucket.week1.sum / bucket.week1.count).toFixed(1)) : null,
        week2: bucket.week2.count > 0 ? parseFloat((bucket.week2.sum / bucket.week2.count).toFixed(1)) : null,
        week3: bucket.week3.count > 0 ? parseFloat((bucket.week3.sum / bucket.week3.count).toFixed(1)) : null,
        week4: bucket.week4.count > 0 ? parseFloat((bucket.week4.sum / bucket.week4.count).toFixed(1)) : null,
      };
    });
  }, [data, dataKey]);

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
      <h3 className="text-lg font-bold text-gray-800 mb-4">{title} (So sánh 4 tuần qua)</h3>
      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={processedData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="name" stroke="#9CA3AF" />
            <YAxis unit={unit} stroke="#9CA3AF" domain={['auto', 'auto']} />
            
            <Tooltip 
              contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}
              cursor={{ stroke: '#9CA3AF', strokeWidth: 1, strokeDasharray: '3 3' }}
            />
            <Legend />
            <Line connectNulls type="monotone" dataKey="week1" name="3 tuần trước" stroke="#F43F5E" strokeWidth={2} dot={false} />
            <Line connectNulls type="monotone" dataKey="week2" name="2 tuần trước" stroke="#F97316" strokeWidth={2} dot={false} />
            <Line connectNulls type="monotone" dataKey="week3" name="Tuần trước" stroke="#3B82F6" strokeWidth={2} dot={false} />
            <Line connectNulls type="monotone" dataKey="week4" name="Tuần này" stroke="#10B981" strokeWidth={3} activeDot={{ r: 5 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}