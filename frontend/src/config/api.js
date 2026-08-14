// Địa chỉ backend API dùng chung cho toàn bộ frontend.
// Có thể override bằng biến môi trường VITE_API_URL (file .env của Vite).
export const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5005";
