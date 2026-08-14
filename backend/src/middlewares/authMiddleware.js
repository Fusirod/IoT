const jwt = require("jsonwebtoken");

const verifyToken = (req, res, next) => {
  const authHeader = req.header("Authorization");
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Truy cập bị từ chối! Vui lòng đăng nhập." });
  }

  try {
    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET chưa được cấu hình");
      return res.status(500).json({ message: "Server chưa cấu hình xác thực" });
    }

    const verified = jwt.verify(token, process.env.JWT_SECRET);

    req.user = verified;

    next();
  } catch (err) {
    return res.status(403).json({ message: "Token không hợp lệ!" });
  }
};

module.exports = verifyToken;
