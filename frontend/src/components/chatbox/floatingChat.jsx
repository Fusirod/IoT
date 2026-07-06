import React, { useState, useRef, useEffect } from 'react';
// Đổi FaRobot thành FaCommentDots để đúng chất "tin nhắn" hơn
import { FaRobot, FaTimes, FaPaperPlane, FaCommentDots } from 'react-icons/fa'; 
import './floatingChat.css'; // <--- Import file CSS vừa tạo

const FloatingChat = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'model', text: 'Xin chào! Mình là trợ lý vườn cây. Bạn cần kiểm tra gì hôm nay? 🌱' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [history, setHistory] = useState([]);
  
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const toggleChat = () => setIsOpen(!isOpen);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg = { role: 'user', text: input };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('http://localhost:5000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: input, history: history }),
      });

      const data = await response.json();
      
      const botMsg = { role: 'model', text: data.reply };
      setMessages(prev => [...prev, botMsg]);
      
      setHistory(prev => [
          ...prev, 
          { role: "user", parts: [{ text: input }] },
          { role: "model", parts: [{ text: data.reply }] }
      ]);

    } catch (error) {
      console.error("Lỗi:", error);
      setMessages(prev => [...prev, { role: 'model', text: '⚠️ Lỗi kết nối server!' }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="floating-chat-container">
      
      {/* --- CỬA SỔ CHAT --- */}
      {isOpen && (
        <div className="chat-window">
          
          {/* Header */}
          <div className="chat-header">
            <div className="header-title">
              <FaRobot size={20} />
              <span>AutoBot</span>
            </div>
            <button onClick={toggleChat} className="close-btn">
              <FaTimes size={16} />
            </button>
          </div>

          {/* Body */}
          <div className="chat-body">
            {messages.map((msg, index) => (
              <div key={index} className={`message-bubble ${msg.role}`}>
                {msg.text}
              </div>
            ))}
            {isLoading && (
              <div className="loading-indicator">Đang soạn tin...</div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Footer */}
          <div className="chat-footer">
            <input 
              className="chat-input"
              placeholder="Nhập câu hỏi..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
              disabled={isLoading}
            />
            <button 
              onClick={sendMessage}
              disabled={isLoading}
              className="send-btn"
            >
              <FaPaperPlane size={14} />
            </button>
          </div>
        </div>
      )}

      {/* --- NÚT TRÒN (Floating Button) --- */}
      {/* Khi đóng thì hiện icon Tin nhắn, khi mở thì hiện dấu X */}
      <button 
        onClick={toggleChat} 
        className={`toggle-button ${isOpen ? 'open' : ''}`}
      >
        {isOpen ? <FaTimes size={24} /> : <FaCommentDots size={28} />}
      </button>

    </div>
  );
};

export default FloatingChat;