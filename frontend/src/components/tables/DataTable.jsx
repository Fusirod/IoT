import { useState } from 'react';
import { FaTable, FaFileDownload, FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { format } from 'date-fns';

export default function DataTable({ data = [], loading = false }) {
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const safeData = Array.isArray(data) ? data : [];
  const sortedData = [...safeData].sort((a, b) =>
    new Date(b.timestamp) - new Date(a.timestamp)
  );

  const totalPages = Math.ceil(sortedData.length / itemsPerPage);
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = sortedData.slice(indexOfFirstItem, indexOfLastItem);

  const exportToCSV = () => {
    const headers = ["Thoi gian,Nhiet do,Do am KK,Do am Dat,Muc nuoc,Anh sang,Bom,Che do"];
    const rows = sortedData.map(item =>
      `${format(new Date(item.timestamp), 'HH:mm dd/MM/yyyy')},${item.temp},${item.hum},${item.soilValid ? item.soil : 'LOI'},${item.waterlevel},${item.light},${item.pump ? 'ON' : 'OFF'},${item.mode}`
    );

    const csvContent = [headers, ...rows].join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    const fileName = `nhat_ky_du_lieu_${format(new Date(), 'ddMMyyyy_HHmm')}.csv`;
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="bg-white p-10 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center justify-center min-h-[300px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-600 mb-4"></div>
        <p className="text-gray-500">Đang tải dữ liệu chi tiết...</p>
      </div>
    );
  }

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">

      <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
        <div>
          <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
            <FaTable className="text-gray-500"/>
            Nhật ký chi tiết (30 ngày)
          </h3>
          <p className="text-sm text-gray-500 mt-1">
            Tổng cộng: <span className="font-bold text-gray-800">{safeData.length}</span> bản ghi
          </p>
        </div>

        <button
          onClick={exportToCSV}
          disabled={safeData.length === 0}
          className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white text-sm font-bold rounded-lg hover:bg-emerald-700 transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <FaFileDownload /> Xuất Excel
        </button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-gray-100 max-h-[500px] overflow-y-auto custom-scrollbar">
        <table className="w-full text-left border-collapse relative">
          <thead className="bg-gray-50 text-gray-600 text-xs uppercase font-bold tracking-wider sticky top-0 z-10 shadow-sm">
            <tr>
              <th className="p-4 bg-gray-50">Thời gian</th>
              <th className="p-4 bg-gray-50">Nhiệt độ</th>
              <th className="p-4 bg-gray-50">Độ ẩm KK</th>
              <th className="p-4 bg-gray-50">Độ ẩm đất</th>
              <th className="p-4 bg-gray-50">Mực nước</th>
              <th className="p-4 bg-gray-50">Ánh sáng</th>
              <th className="p-4 bg-gray-50">Bơm</th>
              <th className="p-4 bg-gray-50">Chế độ</th>
            </tr>
          </thead>
          <tbody className="text-sm divide-y divide-gray-100 bg-white">
            {currentItems.map((item, index) => (
              <tr key={item.id || `${item.timestamp}-${index}`} className="hover:bg-gray-50 transition group">
                <td className="p-4 text-gray-500 font-mono group-hover:text-gray-700">
                  {format(new Date(item.timestamp), 'HH:mm dd/MM/yyyy')}
                </td>

                <td className={`p-4 font-bold ${item.temp > 35 ? 'text-red-600' : 'text-gray-700'}`}>
                    {item.temp}°C
                </td>

                <td className="p-4 font-bold text-emerald-600">
                    {item.hum}%
                </td>

                <td className={`p-4 font-bold ${!item.soilValid ? 'text-red-500' : item.soil < 40 ? 'text-orange-500' : 'text-blue-600'}`}>
                    {item.soilValid ? `${item.soil}%` : 'Lỗi cảm biến'}
                </td>

                <td className={`p-4 font-bold ${item.waterlevel < 20 ? 'text-red-500' : 'text-cyan-600'}`}>
                    {item.waterlevel}%
                </td>
                <td className="p-4 font-bold text-yellow-600">{item.light}%</td>
                <td className={`p-4 font-bold ${item.pump ? 'text-green-600' : 'text-gray-500'}`}>
                    {item.pump ? 'BẬT' : 'TẮT'}
                </td>
                <td className="p-4 font-medium text-gray-700">{item.mode}</td>
              </tr>
            ))}

            {safeData.length === 0 && (
                <tr>
                    <td colSpan="8" className="p-12 text-center text-gray-400 italic">
                        Chưa có dữ liệu nào được ghi nhận.
                    </td>
                </tr>
            )}
          </tbody>
        </table>
      </div>

      {safeData.length > 0 && (
        <div className="flex justify-between items-center mt-6 border-t border-gray-100 pt-4 select-none">
          <button
            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
            disabled={currentPage === 1}
            className="flex items-center gap-1 px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            <FaChevronLeft size={12}/> Trước
          </button>

          <span className="text-sm text-gray-600">
            Trang <span className="font-bold text-emerald-600">{currentPage}</span> / {totalPages}
          </span>

          <button
            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
            disabled={currentPage === totalPages}
            className="flex items-center gap-1 px-4 py-2 text-sm font-medium text-gray-800 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            Tiếp <FaChevronRight size={12}/>
          </button>
        </div>
      )}
    </div>
  );
}
