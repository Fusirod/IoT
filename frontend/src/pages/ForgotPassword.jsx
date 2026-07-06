import { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';

const ForgotPassword = () => {
  const navigate = useNavigate();

  const [step, setStep] = useState(1); 
  const [loading, setLoading] = useState(false);

  const [serverHash, setServerHash] = useState('');
  
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  
  const [message, setMessage] = useState({ type: '', text: '' });

  const handleSendEmail = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const res = await axios.post('http://localhost:5000/api/user/forgot-password', { email });
      
      setServerHash(res.data.hash);
      
      setStep(2);
      setMessage({ type: 'success', text: 'Mã OTP đã được gửi tới email của bạn!' });
    } catch (err) {
      setMessage({ 
        type: 'error', 
        text: err.response?.data?.message || 'Không tìm thấy email hoặc lỗi server.' 
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const payload = {
        email,
        otp,
        hash: serverHash, 
        newPassword
      };

      await axios.post('http://localhost:5000/api/user/reset-password', payload);

      alert('Đổi mật khẩu thành công! Vui lòng đăng nhập lại.');
      navigate('/login');
    } catch (err) {
      setMessage({ 
        type: 'error', 
        text: err.response?.data?.message || 'Mã OTP không đúng hoặc đã hết hạn.' 
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-green-50 flex items-center justify-center p-4 font-sans">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-md p-8 border-t-4 border-green-600">

        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-gray-800">
            {step === 1 ? 'Quên Mật Khẩu?' : 'Đặt Lại Mật Khẩu'}
          </h2>
          <p className="text-gray-500 mt-2 text-sm">
            {step === 1 
              ? 'Nhập email để nhận mã xác thực OTP.' 
              : 'Nhập mã OTP và mật khẩu mới của bạn.'}
          </p>
        </div>

        {message.text && (
          <div className={`mb-6 p-3 rounded-lg text-sm text-center font-medium ${
            message.type === 'error' 
              ? 'bg-red-100 text-red-700 border border-red-200' 
              : 'bg-green-100 text-green-700 border border-green-200'
          }`}>
            {message.text}
          </div>
        )}

        {step === 1 && (
          <form onSubmit={handleSendEmail} className="space-y-6">
            <div>
              <label className="block text-gray-700 text-sm font-semibold mb-2">Email đăng ký</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@plantcare.com"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition duration-200"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-lg transition duration-300 shadow-md flex justify-center items-center"
            >
              {loading ? (
                <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              ) : 'Gửi mã OTP'}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleResetPassword} className="space-y-5">
            <div className="text-center text-sm text-gray-500 bg-gray-50 p-2 rounded">
              Đã gửi mã tới: <span className="font-bold text-gray-800">{email}</span>
            </div>

            <div>
              <label className="block text-gray-700 text-sm font-semibold mb-2">Mã OTP (6 số)</label>
              <input
                type="text"
                required
                maxLength="6"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg text-center tracking-[0.5em] font-bold text-xl focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>

            <div>
              <label className="block text-gray-700 text-sm font-semibold mb-2">Mật khẩu mới</label>
              <input
                type="password"
                required
                minLength="6"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-lg transition duration-300 shadow-md"
            >
              {loading ? 'Đang xử lý...' : 'Xác nhận đổi mật khẩu'}
            </button>

            <button
              type="button"
              onClick={() => setStep(1)}
              className="w-full text-sm text-gray-500 hover:text-green-600 hover:underline mt-2"
            >
              Gửi lại OTP hoặc đổi Email
            </button>
          </form>
        )}

        <div className="mt-8 text-center border-t pt-4">
          <Link to="/login" className="text-sm text-green-600 hover:text-green-800 font-semibold flex items-center justify-center gap-2">
            Quay lại đăng nhập
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;