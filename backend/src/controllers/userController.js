const User = require('../models/UserModel');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const emailService = require('../services/emailService');
const crypto = require('crypto');

const register = async (req, res) => {
  try {
    const { fullname, username, email, phone, password } = req.body;

    const checkEmail = await User.findOne({ email });
    if (checkEmail) return res.status(400).json({ message: "Email này đã được sử dụng" });

    const checkUser = await User.findOne({ username });
    if (checkUser) return res.status(400).json({ message: "Tên đăng nhập đã tồn tại" });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new User({
      fullname,
      username,
      email,
      phone,
      password: hashedPassword,
    });

    await newUser.save();
    res.status(201).json({ message: "Đăng ký thành công" });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const login = async (req, res) => {
    try {
        const { loginInfo, pass } = req.body;

        const user = await User.findOne({ $or: [{email: loginInfo }, {username: loginInfo }] });
        if (!user)
            return res.status(404).json({ message: "Tài khoản không tồn tại" });

        const validPass = await bcrypt.compare(pass, user.password);
        if (!validPass)
            return res.status(400).json({ message: "Mật khẩu không đúng" });

        const token = jwt.sign(
            {
                id: user._id,
                username: user.username
            },
            process.env.JWT_SECRET,
            { expiresIn: '1d'}
        );

        const { pass: userPass, ...userInfo } = user._doc;

        res.status(200).json({
            message: "Đăng nhập thành công!",
            token: token,
            user: userInfo
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

const genOTP = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
};

const signToken = (email, otp, expires) => {
    const data = `${email}.${otp}.${expires}`;
    return crypto.createHmac('sha256', process.env.JWT_SECRET).update(data).digest('hex');
};

const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ message: "Email không tồn tại" });
        }

        const otp = genOTP();

        const ttl = 5 * 60 * 1000; 
        const expires = Date.now() + ttl;

        const hash = signToken(email, otp, expires);

        const subject = "Mã xác thực đặt lại mật khẩu";
        const htmlContent = `
            <div style="padding: 20px; background-color: #f4f4f4;">
                <div style="background-color: white; padding: 20px; border-radius: 5px;">
                    <h3>Xin chào ${user.fullname || 'bạn'},</h3>
                    <p>Mã xác thực (OTP) để đặt lại mật khẩu của bạn là:</p>
                    <h1 style="color: #007bff; letter-spacing: 5px;">${otp}</h1>
                    <p>Mã này sẽ hết hạn sau 5 phút.</p>
                    <p>Vui lòng không chia sẻ mã này cho bất kỳ ai.</p>
                </div>
            </div>
        `;

        await emailService.sendEmail(email, subject, htmlContent);

        res.status(200).json({
            message: "Đã gửi OTP qua email",
            hash: `${hash}.${expires}`, 
            email: email
        });

    } catch (err) {
        console.error("Forgot Password Error:", err);
        res.status(500).json({ message: "Lỗi server khi gửi OTP" });
    }
};

const resetPassword = async (req, res) => {
    try {
        const { email, otp, hash, newPassword } = req.body;

        if (!email || !otp || !hash || !newPassword) {
            return res.status(400).json({ message: "Vui lòng nhập đầy đủ thông tin" });
        }

        const [hashValue, expires] = hash.split('.');

        let now = Date.now();
        if (now > parseInt(expires)) {
            return res.status(400).json({ message: "Mã OTP đã hết hạn. Vui lòng thử lại" });
        }

        const validHash = signToken(email, otp, expires);

        if (validHash !== hashValue) {
            return res.status(400).json({ message: "Mã OTP không chính xác" });
        }

        const user = await User.findOne({ email });
        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(newPassword, salt);
        
        await user.save(); 

        res.status(200).json({ message: "Đổi mật khẩu thành công! Vui lòng đăng nhập lại" });

    } catch (err) {
        console.error("Reset Password Error:", err);
        res.status(500).json({ message: err.message });
    }
};


const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');

    if (!user) {
      return res.status(404).json({ message: "User không tồn tại" });
    }

    res.status(200).json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const changePassword = async (req, res) => {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "Thiếu dữ liệu" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "Người dùng không tồn tại" });
    }

    // 1. Check mật khẩu cũ
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Mật khẩu hiện tại không đúng" });
    }

    // 2. Hash mật khẩu mới
    const salt = await bcrypt.genSalt(10);
    const hashedNewPassword = await bcrypt.hash(newPassword, salt);

    // 3. Update
    user.password = hashedNewPassword;
    await user.save();

    res.status(200).json({
      message: "Đổi mật khẩu thành công"
    });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


const updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { fullname } = req.body;

    if (!fullname) {
      return res.status(400).json({message: "Họ tên không được để trống"})
    }

    const user = await User.findByIdAndUpdate(
      userId, 
      { fullname },
      { new: true}
    ).select("-password");

    if (!user) {
      return res.status(404).json({message: "Không tồn tại người dùng"});
    }

    res.status(200).json({message: "Cập nhật thông tin thành công", user});
  }
  catch (err) {
    res.status(500).json({message: err.message});
  }
};

module.exports = { 
    register, 
    login, 
    forgotPassword,
    resetPassword,
    getProfile,
    changePassword,
    updateProfile
};

