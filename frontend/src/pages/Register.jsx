import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import registerBg from "../assets/register.avif";
import { API_BASE } from "../config/api";

export default function Register() {
  const [formData, setFormData] = useState({
    fullname: "",
    username: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: ""
  });

  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      toast.error("Địa chỉ Email không hợp lệ");
      return;
    }

    const phoneRegex = /^0\d{9}$/;
    if (!phoneRegex.test(formData.phone)) {
      toast.error("Số điện thoại không hợp lệ");
      return;
    }

    if (formData.password.length < 6) {
      toast.warning("Mật khẩu phải có ít nhất 6 ký tự");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      toast.error("Mật khẩu nhập lại không khớp!");
      return;
    }

    setLoading(true);

    try {
      await axios.post(`${API_BASE}/api/user/register`, {
        fullname: formData.fullname,
        username: formData.username,
        email: formData.email,
        phone: formData.phone,
        password: formData.password
      });

      toast.success("Đăng ký thành công! Vui lòng đăng nhập.");
      navigate("/login");

    } catch (err) {
      console.error(err);
      const msg = err.response?.data?.message || "Đăng ký thất bại. Vui lòng thử lại!";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl grid md:grid-cols-2 gap-8 items-center bg-white rounded-2xl overflow-hidden shadow-xl">

        <div className="hidden md:block h-full min-h-[800px] relative order-2 md:order-1">
           <img
             src={registerBg}
             alt="Register background"
             className="w-full h-full object-cover"
           />
           <div className="absolute inset-0 bg-emerald-900/20"></div>
           {/* <div className="absolute top-10 left-10 text-white p-6 backdrop-blur-sm bg-black/10 rounded-xl max-w-xs">
             <h3 className="text-2xl font-bold mb-2">Tham gia ngay</h3>
             <p className="opacity-90">Quản lý vườn thông minh của bạn dễ dàng hơn bao giờ hết.</p>
           </div> */}
        </div>

        <div className="p-8 md:p-12 order-1 md:order-2 overflow-y-auto max-h-screen">
          <div className="text-center mb-6">
            <h2 className="text-3xl font-bold text-emerald-700 mb-2">Tạo tài khoản mới</h2>
            <p className="text-gray-500">Điền đầy đủ thông tin bên dưới</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Họ và tên</label>
              <input type="text" name="fullname" placeholder="Nguyễn Văn A" value={formData.fullname} onChange={handleChange} required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tên đăng nhập</label>
                <input type="text" name="username" placeholder="user123" value={formData.username} onChange={handleChange} required
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Số điện thoại</label>
                <input type="text" name="phone" placeholder="0909..." value={formData.phone} onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input type="email" name="email" placeholder="example@email.com" value={formData.email} onChange={handleChange} required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu</label>
              <input type="password" name="password" placeholder="••••••••" value={formData.password} onChange={handleChange} required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Xác nhận mật khẩu</label>
              <input type="password" name="confirmPassword" placeholder="••••••••" value={formData.confirmPassword} onChange={handleChange} required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>

            <button type="submit" disabled={loading}
              className="w-full py-3 bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-700 transition-all shadow-md disabled:opacity-50 mt-4">
              {loading ? "Đang đăng ký..." : "Đăng ký tài khoản"}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-gray-600">
            Đã có tài khoản?{" "}
            <Link to="/login" className="text-emerald-600 hover:underline font-bold">
              Đăng nhập ngay
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}