const chatService = require('../services/chatService');

exports.handleChat = async (req, res) => {
    try {
        const { message, history } = req.body;

        // Gọi Service để xử lý logic
        const replyText = await chatService.processChat(message, history);

        // Trả kết quả về cho Client
        res.json({ reply: replyText });

    } catch (error) {
        console.error("Controller Error:", error);
        // Trả về lỗi thân thiện
        res.status(500).json({ 
            error: "Có lỗi xảy ra khi xử lý tin nhắn.",
            details: error.message 
        });
    }
};