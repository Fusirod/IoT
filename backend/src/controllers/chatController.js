const chatService = require('../services/chatService');

exports.handleChat = async (req, res) => {
    try {
        const { message, history } = req.body;

        if (typeof message !== 'string' || !message.trim() || message.length > 1000) {
            return res.status(400).json({ error: "Tin nhắn không hợp lệ." });
        }
        if (history !== undefined && (!Array.isArray(history) || history.length > 40)) {
            return res.status(400).json({ error: "Lịch sử hội thoại không hợp lệ." });
        }

        // Gọi Service để xử lý logic
        const replyText = await chatService.processChat(message.trim(), history);

        // Trả kết quả về cho Client
        res.json({ reply: replyText });

    } catch (error) {
        console.error("Controller Error:", error);
        // Trả về lỗi thân thiện
        res.status(500).json({ error: "Có lỗi xảy ra khi xử lý tin nhắn." });
    }
};
