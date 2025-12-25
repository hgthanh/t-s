import { GoogleGenAI } from "@google/genai";
import { GeminiModel, SearchResult, SearchSource } from "../types";

// Lazy initialization
const getAiClient = () => {
  // Access process.env.API_KEY directly so Vite can replace it during build
  const apiKey = process.env.API_KEY || '';
  return new GoogleGenAI({ apiKey });
};

export const performGeminiSearch = async (
  query: string, 
  model: GeminiModel,
  history: {role: string, content: string}[] = []
): Promise<SearchResult> => {
  
  try {
    const ai = getAiClient();
    
    // Construct prompt with history context if available
    let fullPrompt = query;
    
    if (history.length > 0) {
      const contextStr = history.slice(-4).map(h => `${h.role}: ${h.content}`).join('\n');
      fullPrompt = `Context:\n${contextStr}\n\nCurrent Query: ${query}`;
    }

    const response = await ai.models.generateContent({
      model: model,
      contents: fullPrompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    // Extract text
    const text = response.text || "No results found.";

    // Extract grounding metadata (sources)
    const sources: SearchSource[] = [];
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;

    if (chunks) {
      chunks.forEach((chunk: any) => {
        if (chunk.web) {
          sources.push({
            title: chunk.web.title || "Web Result",
            uri: chunk.web.uri,
          });
        }
      });
    }

    return {
      text,
      sources,
    };

  } catch (error) {
    console.error("Gemini Search Error:", error);
    return {
      text: "An error occurred while searching. Please try again.",
      sources: []
    };
  }
};

export const summarizeSearchResults = async (
  query: string,
  sources: SearchSource[]
): Promise<string> => {
  try {
    const ai = getAiClient();
    
    const context = sources
      .slice(0, 8) // Limit to top 8 results to avoid token limits
      .map((s, i) => `[${i+1}] Title: ${s.title}\nURL: ${s.uri}\nSnippet: ${s.snippet || 'No snippet available'}`)
      .join('\n\n');

    const prompt = `You are Thazh Search's intelligent summarizer. 
    
    User Query: "${query}"
    
    Below are the search results found for this query:
    ${context}
    
    Please provide a concise, comprehensive summary of these results in Markdown format. 
    Use bolding for key terms. If the results have conflicting info, mention it. 
    Cite sources using [1], [2] notation where appropriate.`;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview", // Use Flash for fast summarization
      contents: prompt,
    });

    return response.text || "Could not generate summary.";
  } catch (error) {
    console.error("Summarization Error:", error);
    return "Failed to generate summary.";
  }
};