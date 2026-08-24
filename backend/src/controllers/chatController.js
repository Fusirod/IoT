const chatService = require('../services/chatService');

exports.handleChat = async (req, res) => {
    try {
        const { message, history, provider } = req.body;

        if (typeof message !== 'string' || !message.trim() || message.length > 1000) {
            return res.status(400).json({ error: "Tin nhắn không hợp lệ." });
        }
        if (history !== undefined && (!Array.isArray(history) || history.length > 40)) {
            return res.status(400).json({ error: "Lịch sử hội thoại không hợp lệ." });
        }
        if (provider !== undefined && !chatService.PROVIDER_NAMES.includes(provider)) {
            return res.status(400).json({ error: `Provider không hợp lệ. Chọn: ${chatService.PROVIDER_NAMES.join(', ')}.` });
        }

        // provider (tuy chon): 'gemini' | 'openai'. Bo trong -> theo AI_PROVIDER, tu fallback.
        const result = await chatService.processChat(message.trim(), history, provider);

        res.json({ reply: result.reply, provider: result.provider });

    } catch (error) {
        if (error.name === 'AIConfigError') {
            return res.status(400).json({ error: error.message });
        }
        console.error("Controller Error:", error);
        res.status(500).json({ error: "Có lỗi xảy ra khi xử lý tin nhắn." });
    }
};

// GET /api/chat/providers — cho frontend biet provider nao dang san sang.
exports.getProviders = (req, res) => {
    res.json(chatService.getStatus());
};
