// Provider OpenAI (Chat Completions + function calling). Dung chung bo tool voi Gemini.
const OpenAI = require("openai");
const { SYSTEM_PROMPT, TOOL_SPECS, executeTool, buildContextMessage } = require("./chatTools");

const MODEL_NAME = process.env.OPENAI_MODEL || "gpt-4o-mini";
const MAX_TOOL_ROUNDS = 3; // tranh vong lap goi tool vo han

let client = null;
const getClient = () => {
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY chưa được cấu hình");
  if (!client) client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
};

// Chuyen tool spec trung lap sang dinh dang OpenAI.
const OPENAI_TOOLS = TOOL_SPECS.map(t => ({
  type: "function",
  function: { name: t.name, description: t.description, parameters: t.parameters }
}));

// Frontend gui history dinh dang Gemini ({role:'user'|'model', parts:[{text}]}) -> chuyen sang OpenAI.
const convertHistory = history =>
  (Array.isArray(history) ? history : [])
    .filter(h => h && (h.role === "user" || h.role === "model") && Array.isArray(h.parts))
    .map(h => ({
      role: h.role === "model" ? "assistant" : "user",
      content: h.parts
        .map(p => p?.text)
        .filter(t => typeof t === "string")
        .join("\n")
    }))
    .filter(m => m.content.trim().length > 0);

const safeParseArgs = raw => {
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

exports.isConfigured = () => Boolean(process.env.OPENAI_API_KEY);

exports.chat = async (message, history) => {
  const openai = getClient();
  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    ...convertHistory(history),
    { role: "user", content: buildContextMessage(message) }
  ];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const completion = await openai.chat.completions.create({
      model: MODEL_NAME,
      messages,
      tools: OPENAI_TOOLS,
      tool_choice: "auto"
    });

    const reply = completion.choices[0]?.message;
    if (!reply) throw new Error("OpenAI không trả về nội dung");

    if (!reply.tool_calls || reply.tool_calls.length === 0) {
      return reply.content || "";
    }

    // Model muon goi tool: thuc thi roi noi ket qua vao hoi thoai, goi tiep.
    messages.push(reply);
    for (const call of reply.tool_calls) {
      const result = await executeTool(call.function.name, safeParseArgs(call.function.arguments));
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }

  // Qua so vong cho phep: ep model tra loi bang text.
  const final = await openai.chat.completions.create({ model: MODEL_NAME, messages });
  return final.choices[0]?.message?.content || "";
};
