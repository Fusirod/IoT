const jwt = require('jsonwebtoken');

const verifyToken = (req, res, next) => {
  const authHeader = req.header('Authorization');
  const token = authHeader && authHeader.split(' ')[1]; 

  if (!token) {
    return res.status(401).json({ message: "Truy cập bị từ chối! Vui lòng đăng nhập." });
  }

  try {
    const verified = jwt.verify(token, process.env.JWT_SECRET || "bi_mat_khong_bat_mi");
    
    req.user = verified;
    
    next();
  } catch (err) {
    res.status(403).json({ message: "Token không hợp lệ!" });
  }
};

module.exports = verifyToken;