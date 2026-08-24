// Provider Gemini (Google). Nem loi ra ngoai de lop dieu phoi co the fallback sang provider khac.
const { GoogleGenerativeAI } = require("@google/generative-ai");
const { SYSTEM_PROMPT, TOOL_SPECS, executeTool, buildContextMessage } = require("./chatTools");

const MODEL_NAME = process.env.GEMINI_MODEL || "gemini-2.5-flash";

let model = null;
const getModel = () => {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY chưa được cấu hình");
  if (!model) {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    model = genAI.getGenerativeModel({
      model: MODEL_NAME,
      tools: [{ functionDeclarations: TOOL_SPECS }],
      systemInstruction: SYSTEM_PROMPT
    });
  }
  return model;
};

// Frontend gui history theo dinh dang Gemini san: [{ role: 'user'|'model', parts: [{ text }] }]
const sanitizeHistory = history =>
  (Array.isArray(history) ? history : [])
    .filter(h => h && (h.role === "user" || h.role === "model") && Array.isArray(h.parts))
    .map(h => ({ role: h.role, parts: h.parts.filter(p => typeof p?.text === "string") }))
    .filter(h => h.parts.length > 0);

exports.isConfigured = () => Boolean(process.env.GEMINI_API_KEY);

exports.chat = async (message, history) => {
  const chat = getModel().startChat({ history: sanitizeHistory(history) });

  const result = await chat.sendMessage(buildContextMessage(message));
  const response = result.response;
  const functionCalls = response.functionCalls();

  if (!functionCalls || functionCalls.length === 0) {
    return response.text();
  }

  const functionResponses = await Promise.all(
    functionCalls.map(async call => ({
      functionResponse: { name: call.name, response: await executeTool(call.name, call.args || {}) }
    }))
  );

  const followUp = await chat.sendMessage(functionResponses);
  return followUp.response.text();
};
