// Lop dieu phoi AI: chon provider theo yeu cau / cau hinh, tu fallback khi mot ben loi.
//
// Bien moi truong:
//   AI_PROVIDER   = gemini | openai   (provider uu tien; mac dinh gemini). Provider con lai lam du phong.
//   GEMINI_API_KEY, OPENAI_API_KEY    (thieu key nao thi provider do bi bo qua)
//   OPENAI_MODEL  (mac dinh gpt-4o-mini), GEMINI_MODEL (mac dinh gemini-2.5-flash)
//
// Client co the chi dinh provider cho tung request qua body.provider ('gemini' | 'openai').
const providers = {
  gemini: require("./geminiProvider"),
  openai: require("./openaiProvider")
};

const PROVIDER_NAMES = Object.keys(providers);
const FALLBACK_REPLY = "Xin lỗi, hệ thống đang bận một chút!";

class AIConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = "AIConfigError";
  }
}

const resolveOrder = requested => {
  if (requested) {
    if (!PROVIDER_NAMES.includes(requested)) {
      throw new AIConfigError(`Provider không hợp lệ: ${requested}. Chọn ${PROVIDER_NAMES.join(" hoặc ")}.`);
    }
    if (!providers[requested].isConfigured()) {
      throw new AIConfigError(`${requested} chưa được cấu hình API key trên server.`);
    }
    return [requested]; // chi dinh ro -> khong fallback, de nguoi dung biet provider nao tra loi
  }

  const preferred = PROVIDER_NAMES.includes(process.env.AI_PROVIDER) ? process.env.AI_PROVIDER : "gemini";
  const order = [preferred, ...PROVIDER_NAMES.filter(p => p !== preferred)];
  return order.filter(p => providers[p].isConfigured());
};

/**
 * @returns {Promise<{reply: string, provider: string}>}
 */
const processChat = async (message, history, requestedProvider) => {
  const order = resolveOrder(requestedProvider);
  if (order.length === 0) {
    throw new AIConfigError("Chưa cấu hình API key cho bất kỳ AI provider nào (GEMINI_API_KEY / OPENAI_API_KEY).");
  }

  let lastError = null;
  for (const name of order) {
    try {
      const reply = await providers[name].chat(message, history);
      if (typeof reply === "string" && reply.trim()) {
        return { reply, provider: name };
      }
      throw new Error(`${name} trả về nội dung rỗng`);
    } catch (err) {
      lastError = err;
      console.error(`[AI] Provider ${name} lỗi:`, err.message);
    }
  }

  console.error("[AI] Tất cả provider đều lỗi, trả lời mặc định.");
  return { reply: FALLBACK_REPLY, provider: "none", error: lastError?.message };
};

const getStatus = () => ({
  preferred: PROVIDER_NAMES.includes(process.env.AI_PROVIDER) ? process.env.AI_PROVIDER : "gemini",
  providers: PROVIDER_NAMES.map(name => ({ name, configured: providers[name].isConfigured() }))
});

module.exports = { processChat, getStatus, AIConfigError, PROVIDER_NAMES };
