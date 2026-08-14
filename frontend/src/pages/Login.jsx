import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import loginBg from "../assets/login.avif";
import { API_BASE } from "../config/api";


export default function Login() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await axios.post(`${API_BASE}/api/user/login`, {
        loginInfo: identifier,
        pass: password
      });

      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.user));

      toast.success("Đăng nhập thành công")
      navigate("/");
    } catch (err) {
      console.error("Login Error:", err);
      if (err.response && err.response.data && err.response.data.message) {
        toast.error(err.response.data.message);
      } else {
        toast.error("Lỗi kết nối server! Vui lòng thử lại sau.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl grid md:grid-cols-2 gap-8 items-center bg-white rounded-2xl overflow-hidden shadow-xl">

        <div className="p-8 md:p-12">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-emerald-700 mb-2">Chào mừng trở lại</h2>
            <p className="text-gray-500">Đăng nhập để quản lý vườn cây của bạn</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Username/Email</label>
              <input
                type="text"
                placeholder="example@email.com hoặc username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu</label>
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                required
              />
            </div>

            <div className="text-right">
              <Link to="/forgot-password" className="text-sm text-emerald-600 hover:underline font-medium">
                Quên mật khẩu?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-700 transition-all shadow-md hover:shadow-lg disabled:opacity-50"
            >
              {loading ? "Đang xử lý..." : "Đăng nhập"}
            </button>
          </form>

          <div className="mt-8 text-center text-sm text-gray-600">
            Bạn chưa có tài khoản?{" "}
            <Link to="/register" className="text-emerald-600 hover:underline font-bold">
              Đăng ký ngay
            </Link>
          </div>
        </div>

        <div className="hidden md:block h-full min-h-[600px] relative">
           <img
             src={loginBg}
             alt="Plant background"
             className="w-full h-full object-cover"
           />
           <div className="absolute inset-0 bg-emerald-900/20"></div>
           {/* <div className="absolute bottom-10 left-10 text-white p-6 backdrop-blur-sm bg-black/10 rounded-xl max-w-xs">
             <h3 className="text-2xl font-bold mb-2">PlantCare IoT</h3>
             <p className="opacity-90">Giám sát độ ẩm, nhiệt độ và điều khiển tưới tiêu tự động.</p>
           </div> */}
        </div>

      </div>
    </div>
  );
}