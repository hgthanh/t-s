export enum ModelProvider {
  MANUAL = 'MANUAL',
  GEMINI = 'GEMINI',
  OPENROUTER = 'OPENROUTER'
}

export enum GeminiModel {
  FLASH = 'gemini-3-flash-preview',
  PRO = 'gemini-3-pro-preview'
}

export enum OpenRouterModel {
  R1_FREE = 'deepseek/deepseek-r1:free',
  DOLPHIN = 'cognitivecomputations/dolphin-mixtral-8x7b',
  GEMINI_FLASH_LITE = 'google/gemini-2.0-flash-lite-preview-02-05:free',
  LLAMA_3_8B = 'meta-llama/llama-3-8b-instruct:free',
  QWEN_TURBO = 'qwen/qwen-turbo'
}

export type SearchTab = 'all' | 'images' | 'videos' | 'news';

export interface SearchSource {
  title: string;
  uri: string;
  snippet?: string;
  displayLink?: string;
  image?: string;
  pagemap?: any;
}

export interface SearchResult {
  text: string;
  sources: SearchSource[];
  isThinking?: boolean;
  thoughtProcess?: string; // For reasoning models
  meta?: {
    searchTime?: number;
    totalResults?: string;
  };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  sources?: SearchSource[];
  thoughtProcess?: string;
  summary?: string; // AI Summary for manual search results
  timestamp: number;
  provider?: ModelProvider;
  isSummarizing?: boolean; // Loading state for summary
  tab?: SearchTab; // To track which tab this search belongs to
}

export interface HistoryItem {
  query: string;
  timestamp: number;
}

export interface User {
  id: string;
  email: string;
  name?: string;
  picture?: string;
  full_name?: string;
  avatar_url?: string;
}

export interface AppConfig {
  thazhClientId: string;
  thazhClientSecret: string;
  cloudinaryCloudName: string;
  cloudinaryUploadPreset: string;
  cloudinaryApiKey?: string;
  cloudinaryApiSecret?: string;
}

export interface AppState {
  query: string;
  messages: ChatMessage[];
  isLoading: boolean;
  provider: ModelProvider;
  geminiModel: GeminiModel;
  openRouterModel: OpenRouterModel;
  openRouterKey: string;
  googleSearchKey: string;
  googleCx: string;
  hasSearched: boolean;
  activeTab: SearchTab;
  user: User | null;
  config: AppConfig;
}