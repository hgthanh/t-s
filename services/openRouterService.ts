import { OpenRouterModel, SearchResult } from "../types";

export const performOpenRouterChat = async (
  query: string,
  model: OpenRouterModel,
  apiKey: string,
  history: {role: string, content: string}[] = []
): Promise<SearchResult> => {
  if (!apiKey) {
    throw new Error("OpenRouter API Key is missing.");
  }

  try {
    const messages = [
      ...history.map(h => ({ role: h.role === 'model' ? 'assistant' : 'user', content: h.content })),
      { role: 'user', content: query }
    ];

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://thazh-search.app", // Updated URL
        "X-Title": "Thazh Search" // Updated Title
      },
      body: JSON.stringify({
        model: model,
        messages: messages,
      })
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || "OpenRouter Request Failed");
    }

    const data = await response.json();
    let content = data.choices?.[0]?.message?.content || "";
    let thoughtProcess = "";

    // DeepSeek R1 often puts thoughts in <think> tags
    const thinkMatch = content.match(/<think>([\s\S]*?)<\/think>/);
    if (thinkMatch) {
      thoughtProcess = thinkMatch[1].trim();
      content = content.replace(/<think>[\s\S]*?<\/think>/, '').trim();
    }

    return {
      text: content,
      sources: [], // OpenRouter R1 free usually doesn't return cited sources in standard format
      thoughtProcess
    };

  } catch (error: any) {
    console.error("OpenRouter Error:", error);
    return {
      text: `Error: ${error.message}`,
      sources: []
    };
  }
};