import { useState, useEffect } from 'react';
import axios from 'axios';
import { FaUser, FaLock, FaEnvelope, FaSave, FaCamera, FaLeaf } from 'react-icons/fa';
import { toast } from 'react-toastify';

export default function Profile() {
  const [userInfo, setUserInfo] = useState({
    name: "",
    email: "",
    joinDate: ""
  });

  const [passwords, setPasswords] = useState({
    current: "",
    new: "",
    confirm: ""
  });

  const [loading, setLoading] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          alert("Bạn chưa đăng nhập");
          setLoadingProfile(false);
          return;
        }

        const res = await axios.get(
          "http://localhost:5000/api/user/profile",
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );

        setUserInfo({
          name: res.data.fullname,
          email: res.data.email,
          joinDate: new Date(res.data.createdAt).toLocaleDateString("vi-VN")
        });

      } catch (err) {
        console.error(err);

        if (err.response?.status === 401 || err.response?.status === 403) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          window.location.href = "/login";
        } else {
          alert("Không thể tải thông tin người dùng");
        }
      } finally {
        setLoadingProfile(false);
      }
    };

    fetchProfile();
  }, []);

  const handleUpdateInfo = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        alert("Phiên đăng nhập hết hạn");
        window.location.href = "/login";
        return;
      }

      const res = await axios.put(
        "http://localhost:5000/api/user/update-profile",
        { fullname: userInfo.name },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setUserInfo(prev => ({
        ...prev,
        name: res.data.user.fullname
      }));

      alert("Cập nhật thông tin thành công!");

    } catch (err) {
      console.error("Update profile error:", err.response?.data || err.message);
      alert(err.response?.data?.message || "Cập nhật thất bại");
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();

    if (!passwords.current || !passwords.new || !passwords.confirm) {
      alert("Vui lòng nhập đầy đủ thông tin");
      return;
    }

    if (passwords.new !== passwords.confirm) {
      alert("Mật khẩu xác nhận không khớp!");
      return;
    }

    if (passwords.new.length < 6) {
      alert("Mật khẩu mới phải có ít nhất 6 ký tự");
      return;
    }

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        alert("Phiên đăng nhập đã hết hạn");
        window.location.href = "/login";
        return;
      }

      await axios.put(
        "http://localhost:5000/api/user/change-password",
        {
          currentPassword: passwords.current,
          newPassword: passwords.new,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      alert("Đổi mật khẩu thành công! Vui lòng đăng nhập lại");

      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";

    } catch (err) {
      console.error("Change password error:", err.response?.data || err.message);
      alert(err.response?.data?.message || "Đổi mật khẩu thất bại");
    }
  };

  if (loadingProfile) {
    return (
      <div className="text-center mt-10 text-gray-500">
        Đang tải hồ sơ...
      </div>
    );
  }


  return (
    <div className="max-w-5xl mx-auto space-y-8">
      
      <div className="flex flex-col md:flex-row justify-between items-end gap-4 border-b border-gray-200 pb-6">
        <div>
          <h2 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
            Hồ sơ của bạn
          </h2>
          <p className="text-gray-500 mt-2">Quản lý thông tin cá nhân và bảo mật tài khoản</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        <div className="lg:col-span-1">
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center text-center relative overflow-hidden">
            
            <div className="absolute top-0 left-0 w-full h-24 bg-gradient-to-r from-emerald-50 to-teal-50"></div>

            <div className="relative z-10 mb-4 group">
              <div className="w-32 h-32 bg-white rounded-full flex items-center justify-center border-4 border-white shadow-md overflow-hidden">
                <div className="w-full h-full bg-emerald-100 flex items-center justify-center text-emerald-600">
                    <FaUser size={48} />
                </div>
              </div>
              {/* Nút upload ảnh (UI only) */}
              {/* <button className="absolute bottom-0 right-0 p-2 bg-gray-800 text-white rounded-full hover:bg-black transition shadow-sm border-2 border-white">
                <FaCamera size={14} />
              </button> */}
            </div>

            <h3 className="text-2xl font-bold text-gray-800 mb-1">{userInfo.name}</h3>
            <p className="text-gray-500 text-sm mb-6">{userInfo.email}</p>

            <div className="w-full border-t border-gray-100 pt-6">
                <div className="flex items-center justify-center gap-2 text-sm text-gray-500">
                    <FaLeaf className="text-emerald-500"/>
                    <span>Thành viên từ: <b>{userInfo.joinDate}</b></span>
                </div>
            </div>
          </div>
        </div>

        {/* --- CỘT PHẢI: FORM CHỈNH SỬA --- */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* 1. Form thông tin cơ bản */}
          <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-gray-100">
            <h3 className="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2">
                <span className="w-1 h-6 bg-emerald-500 rounded-full"></span>
                Thông tin cá nhân
            </h3>
            
            <form onSubmit={handleUpdateInfo} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Tên */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Họ và tên</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400"><FaUser /></span>
                    <input 
                      type="text" 
                      value={userInfo.name}
                      onChange={(e) => setUserInfo({...userInfo, name: e.target.value})}
                      className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition outline-none"
                    />
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Email đăng nhập</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400"><FaEnvelope /></span>
                    <input 
                      type="email" 
                      value={userInfo.email}
                      disabled // Email thường không cho sửa, hoặc phải xác thực lại
                      className="w-full pl-10 pr-4 py-2.5 border border-gray-200 bg-gray-50 text-gray-500 rounded-lg cursor-not-allowed outline-none"
                    />
                  </div>
                  <p className="text-xs text-gray-400 mt-1 italic">* Không thể thay đổi email</p>
                </div>
              </div>

              <div className="pt-2 text-right">
                <button 
                    type="submit" 
                    disabled={loading}
                    className="px-6 py-2.5 bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-700 transition shadow-md hover:shadow-lg disabled:opacity-70 flex items-center gap-2 ml-auto"
                >
                  {loading ? "Đang lưu..." : <><FaSave /> Lưu thay đổi</>}
                </button>
              </div>
            </form>
          </div>

          {/* 2. Form đổi mật khẩu */}
          <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-gray-100">
            <h3 className="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2">
                <span className="w-1 h-6 bg-orange-500 rounded-full"></span>
                Đổi mật khẩu
            </h3>

            <form onSubmit={handleChangePassword} className="space-y-5">
              {/* Mật khẩu cũ */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Mật khẩu hiện tại</label>
                <div className="relative">
                   <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400"><FaLock /></span>
                   <input 
                    type="password" 
                    placeholder="••••••••" 
                    value={passwords.current}
                    onChange={(e) => setPasswords({...passwords, current: e.target.value})}
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition outline-none"
                   />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Mật khẩu mới */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Mật khẩu mới</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400"><FaLock /></span>
                    <input 
                      type="password" 
                      value={passwords.new}
                      onChange={(e) => setPasswords({...passwords, new: e.target.value})}
                      className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition outline-none"
                    />
                  </div>
                </div>

                {/* Xác nhận */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Nhập lại mật khẩu mới</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400"><FaLock /></span>
                    <input 
                      type="password" 
                      value={passwords.confirm}
                      onChange={(e) => setPasswords({...passwords, confirm: e.target.value})}
                      className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 text-right">
                <button type="submit" className="px-6 py-2.5 bg-gray-800 text-white font-bold rounded-lg hover:bg-gray-900 transition shadow-md hover:shadow-lg flex items-center gap-2 ml-auto">
                  Cập nhật mật khẩu
                </button>
              </div>
            </form>
          </div>

        </div>
      </div>
    </div>
  );
}