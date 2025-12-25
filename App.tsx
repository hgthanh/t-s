import React, { useState, useRef, useEffect, createContext, useContext } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { 
  ModelProvider, 
  GeminiModel, 
  OpenRouterModel, 
  SearchResult, 
  ChatMessage, 
  SearchSource,
  SearchTab,
  HistoryItem,
  User,
  AppConfig
} from './types';
import { performGeminiSearch, summarizeSearchResults } from './services/geminiService';
import { performOpenRouterChat } from './services/openRouterService';
import { performGoogleSearch } from './services/googleSearchService';
import { initiateLogin, exchangeCodeForToken, fetchUserInfo } from './services/authService';
import { saveToCloudinary, loadFromCloudinary } from './services/storageService';
import { 
  SearchIcon, 
  SparklesIcon, 
  SendIcon,
  BrainIcon,
  GoogleIcon,
  HistoryIcon,
  ChatIcon,
  SettingsIcon
} from './components/Icons';

// --- Configuration ---

const DEFAULT_GOOGLE_KEY = "AIzaSyCoLKTxbsL0hsqSEGcBMIjT5p4ospURJfM";
const DEFAULT_GOOGLE_CX = "d4ca787aa44e446d5";
const DEFAULT_OPENROUTER_KEY = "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";

// --- Types ---

type Page = 'home' | 'search' | 'chat' | 'history';

// --- Components ---

const MarkdownContent = ({ content }: { content: string }) => {
  return (
    <ReactMarkdown 
      remarkPlugins={[remarkGfm]}
      className="prose prose-invert prose-slate max-w-none prose-a:text-blue-400 prose-a:no-underline hover:prose-a:underline prose-headings:text-slate-200 prose-strong:text-white"
      components={{
        a: ({node, ...props}) => <a target="_blank" rel="noopener noreferrer" {...props} />
      }}
    >
      {content}
    </ReactMarkdown>
  );
};

const ResultCard: React.FC<{ source: SearchSource }> = ({ source }) => (
  <div className="group bg-[#1e293b]/50 p-4 rounded-xl border border-slate-700/50 hover:bg-[#1e293b] hover:border-slate-600 transition-all flex gap-4 mb-4">
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-2 mb-1.5">
        <div className="w-5 h-5 rounded-full bg-slate-700/50 flex items-center justify-center text-[10px] text-slate-400">
           {source.uri.includes('youtube.com') ? '▶' : new URL(source.uri).hostname.charAt(0).toUpperCase()}
        </div>
        <div className="flex flex-col">
          <span className="text-xs text-slate-400 truncate max-w-[200px]">{new URL(source.uri).hostname}</span>
        </div>
      </div>
      <a href={source.uri} target="_blank" rel="noreferrer" className="block">
        <h3 className="text-base text-blue-400 hover:text-blue-300 font-medium hover:underline leading-snug mb-2">
          {source.title}
        </h3>
      </a>
      <p className="text-sm text-slate-300 leading-relaxed line-clamp-2">
        {source.snippet}
      </p>
    </div>
    {/* Thumbnail */}
    {source.image && (
      <div className="hidden sm:block flex-shrink-0 w-24 h-24 rounded-lg overflow-hidden border border-slate-700/50 bg-slate-900">
        <img 
          src={source.image} 
          alt="" 
          className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" 
          onError={(e) => (e.currentTarget.style.display = 'none')}
        />
      </div>
    )}
  </div>
);

const SettingsModal = ({ 
  isOpen, 
  onClose, 
  config, 
  onSave 
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  config: AppConfig; 
  onSave: (cfg: AppConfig) => void 
}) => {
  const [localConfig, setLocalConfig] = useState(config);

  useEffect(() => { setLocalConfig(config); }, [config]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-[#1e293b] border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl overflow-y-auto max-h-[90vh]">
        <h2 className="text-xl font-bold text-white mb-4">Cài đặt</h2>
        <div className="space-y-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Thazh Client ID</label>
            <input 
              className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-sm text-white focus:border-blue-500 outline-none"
              value={localConfig.thazhClientId}
              onChange={e => setLocalConfig({...localConfig, thazhClientId: e.target.value})}
              placeholder="Nhập Client ID..."
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Thazh Client Secret</label>
            <input 
              className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-sm text-white focus:border-blue-500 outline-none"
              type="password"
              value={localConfig.thazhClientSecret}
              onChange={e => setLocalConfig({...localConfig, thazhClientSecret: e.target.value})}
              placeholder="Nhập Client Secret..."
            />
          </div>
          <div className="pt-2 border-t border-slate-700">
             <label className="block text-xs text-blue-400 font-semibold mb-2">Cloudinary Storage</label>
             <div className="space-y-3">
               <div>
                  <label className="block text-xs text-slate-400 mb-1">Cloud Name</label>
                  <input 
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-sm text-white focus:border-blue-500 outline-none"
                    value={localConfig.cloudinaryCloudName}
                    onChange={e => setLocalConfig({...localConfig, cloudinaryCloudName: e.target.value})}
                    placeholder="e.g. demo"
                  />
               </div>
               <div>
                  <label className="block text-xs text-slate-400 mb-1">API Key</label>
                  <input 
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-sm text-white focus:border-blue-500 outline-none"
                    value={localConfig.cloudinaryApiKey || ''}
                    onChange={e => setLocalConfig({...localConfig, cloudinaryApiKey: e.target.value})}
                    placeholder="Optional if using Preset"
                  />
               </div>
               <div>
                  <label className="block text-xs text-slate-400 mb-1">API Secret</label>
                  <input 
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-sm text-white focus:border-blue-500 outline-none"
                    type="password"
                    value={localConfig.cloudinaryApiSecret || ''}
                    onChange={e => setLocalConfig({...localConfig, cloudinaryApiSecret: e.target.value})}
                    placeholder="Optional if using Preset"
                  />
               </div>
               <div>
                  <label className="block text-xs text-slate-400 mb-1">Upload Preset (Unsigned)</label>
                  <input 
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-sm text-white focus:border-blue-500 outline-none"
                    value={localConfig.cloudinaryUploadPreset}
                    onChange={e => setLocalConfig({...localConfig, cloudinaryUploadPreset: e.target.value})}
                    placeholder="Optional if using API Key"
                  />
               </div>
             </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-6">
          <button onClick={onClose} className="px-4 py-2 text-slate-400 hover:text-white transition-colors">Hủy</button>
          <button 
            onClick={() => { onSave(localConfig); onClose(); }} 
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-medium"
          >
            Lưu
          </button>
        </div>
      </div>
    </div>
  );
};

// --- Context ---

interface SearchContextType {
  messages: ChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  history: HistoryItem[];
  addToHistory: (q: string) => void;
  performSearch: (q: string, provider: ModelProvider, tab: SearchTab) => Promise<void>;
  isLoading: boolean;
  provider: ModelProvider;
  setProvider: (p: ModelProvider) => void;
  openRouterModel: OpenRouterModel;
  setOpenRouterModel: (m: OpenRouterModel) => void;
  activeTab: SearchTab;
  setActiveTab: (t: SearchTab) => void;
  handleSummarize: (msgId: string, userQuery: string, sources: SearchSource[]) => void;
  currentPage: Page;
  setCurrentPage: (p: Page) => void;
  currentQuery: string;
  setCurrentQuery: (q: string) => void;
  user: User | null;
  login: () => void;
  logout: () => void;
  config: AppConfig;
  updateConfig: (c: AppConfig) => void;
  showSettings: boolean;
  setShowSettings: (v: boolean) => void;
}

const SearchContext = createContext<SearchContextType | undefined>(undefined);

const useSearch = () => {
  const context = useContext(SearchContext);
  if (!context) throw new Error("useSearch must be used within a SearchProvider");
  return context;
};

// --- Pages & Layout ---

const Layout = ({ children }: { children?: React.ReactNode }) => {
  const { 
    provider, setProvider, openRouterModel, setOpenRouterModel, 
    activeTab, setActiveTab, currentPage, setCurrentPage, 
    performSearch, currentQuery, setCurrentQuery, 
    user, login, logout, setShowSettings
  } = useSearch();
  const [headerInput, setHeaderInput] = useState("");
  
  useEffect(() => {
    setHeaderInput(currentQuery);
  }, [currentQuery]);

  const isHome = currentPage === 'home';
  const isSearch = currentPage === 'search';

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!headerInput.trim()) return;
    performSearch(headerInput, ModelProvider.MANUAL, 'all');
    setCurrentPage('search');
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-200 font-sans selection:bg-blue-500/30 flex flex-col">
      <header className={`fixed top-0 w-full z-40 bg-[#0f172a]/95 backdrop-blur-md border-b border-white/5 transition-all duration-300 ${!isHome ? 'h-auto py-3' : 'h-16 flex items-center border-transparent'}`}>
        <div className="max-w-7xl mx-auto px-4 w-full">
          <div className="flex items-center justify-between gap-4">
            
            {/* Logo */}
            <div 
              onClick={() => setCurrentPage('home')}
              className="flex items-center gap-2 cursor-pointer flex-shrink-0"
            >
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
                <SparklesIcon className="w-5 h-5 text-white" />
              </div>
              <span className={`font-bold text-lg tracking-tight text-white ${!isHome ? 'hidden md:block' : ''}`}>Thazh</span>
            </div>

            {/* Header Search Bar (Hidden on Home) */}
            {!isHome && (
              <div className="flex-1 max-w-2xl mx-4">
                 <form onSubmit={handleHeaderSearch} className="relative group">
                    <input 
                       type="text" 
                       value={headerInput}
                       onChange={(e) => setHeaderInput(e.target.value)}
                       className="w-full bg-slate-800 border border-slate-700 rounded-full py-2.5 pl-4 pr-12 text-sm text-white focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 outline-none transition-all shadow-sm"
                       placeholder="Tìm kiếm..."
                    />
                    <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-blue-400 hover:text-white">
                       <SearchIcon className="w-4 h-4" />
                    </button>
                 </form>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-2 flex-shrink-0">
               {/* Mode Toggle */}
               <div className="relative group">
                 <select 
                   value={provider === ModelProvider.OPENROUTER ? openRouterModel : provider}
                   onChange={(e) => {
                     const val = e.target.value;
                     if (val === ModelProvider.MANUAL || val === ModelProvider.GEMINI) {
                       setProvider(val as ModelProvider);
                       if(val === ModelProvider.GEMINI) setCurrentPage('chat');
                     } else {
                       setProvider(ModelProvider.OPENROUTER);
                       setOpenRouterModel(val as OpenRouterModel);
                       setCurrentPage('chat');
                     }
                   }}
                   className="appearance-none bg-transparent hover:bg-slate-800 rounded-full p-2 text-slate-400 hover:text-white cursor-pointer focus:outline-none w-8 h-8"
                 >
                    <optgroup label="Chế độ">
                      <option value={ModelProvider.MANUAL}>Tìm kiếm Web</option>
                      <option value={ModelProvider.GEMINI}>Trò chuyện AI (Gemini)</option>
                    </optgroup>
                    <optgroup label="Mô hình AI (OpenRouter)">
                      <option value={OpenRouterModel.R1_FREE}>DeepSeek R1</option>
                      <option value={OpenRouterModel.GEMINI_FLASH_LITE}>Gemini Flash Lite</option>
                      <option value={OpenRouterModel.LLAMA_3_8B}>Llama 3</option>
                    </optgroup>
                 </select>
                 <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    {provider === ModelProvider.MANUAL ? <GoogleIcon className="w-5 h-5 text-slate-400" /> : <ChatIcon className="w-5 h-5 text-slate-400" />}
                 </div>
               </div>

               <button 
                  onClick={() => setCurrentPage('history')}
                  className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-full transition-colors relative" 
                  title="Lịch sử"
               >
                 <HistoryIcon className="w-5 h-5" />
               </button>
               
               <button 
                  onClick={() => setShowSettings(true)}
                  className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-full transition-colors relative" 
                  title="Cài đặt"
               >
                 <SettingsIcon className="w-5 h-5" />
               </button>

               {/* User Profile / Login */}
               {user ? (
                 <div 
                   onClick={logout}
                   className="w-8 h-8 rounded-full ml-2 border-2 border-slate-700 cursor-pointer hover:border-red-500 overflow-hidden relative"
                   title={`Đăng xuất: ${user.name || user.email}`}
                 >
                   {user.picture || user.avatar_url ? (
                     <img src={user.picture || user.avatar_url} alt="User" className="w-full h-full object-cover" />
                   ) : (
                     <div className="w-full h-full bg-gradient-to-tr from-purple-500 to-pink-500 flex items-center justify-center text-xs font-bold text-white">
                        {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                     </div>
                   )}
                 </div>
               ) : (
                 <button 
                   onClick={login}
                   className="ml-2 px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-full transition-colors shadow-lg shadow-blue-500/20"
                 >
                   Login
                 </button>
               )}
            </div>
          </div>

          {/* Tabs */}
          {isSearch && (
             <div className="flex items-center gap-6 mt-4 ml-0 md:ml-12 overflow-x-auto no-scrollbar">
                {[
                  { id: 'all', label: 'Tất cả' },
                  { id: 'images', label: 'Hình ảnh' },
                  { id: 'videos', label: 'Video' },
                  { id: 'news', label: 'Tin tức' }
                ].map(tab => (
                  <button 
                    key={tab.id}
                    onClick={() => {
                       setActiveTab(tab.id as SearchTab);
                       performSearch(currentQuery, ModelProvider.MANUAL, tab.id as SearchTab);
                    }}
                    className={`pb-3 text-xs md:text-sm font-medium transition-colors relative whitespace-nowrap ${activeTab === tab.id ? 'text-blue-400' : 'text-slate-400 hover:text-slate-300'}`}
                  >
                    {tab.label}
                    {activeTab === tab.id && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-400 rounded-t-full" />}
                  </button>
                ))}
             </div>
          )}
        </div>
      </header>
      
      <main className={`flex-1 flex flex-col items-center px-4 w-full max-w-7xl mx-auto transition-all ${!isHome ? 'pt-32 md:pt-36 pb-10' : 'justify-center pt-0 h-screen'}`}>
        {children}
      </main>
    </div>
  );
};

// ... HomePage, SearchPage, ChatPage, HistoryPage components remain the same ...

const HomePage = () => {
  const [input, setInput] = useState("");
  const { setProvider, performSearch, setCurrentPage } = useSearch();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setProvider(ModelProvider.MANUAL);
    performSearch(input, ModelProvider.MANUAL, 'all');
    setCurrentPage('search');
  };

  return (
    <div className="text-center w-full max-w-2xl animate-fade-in">
      <h1 className="text-5xl md:text-7xl font-extrabold text-white mb-8 tracking-tight flex items-center justify-center gap-4">
        Thazh
      </h1>
      
      <form onSubmit={handleSearch} className="relative group w-full mb-8">
         <div className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400">
            <SearchIcon className="w-6 h-6" />
         </div>
         <input
           type="text"
           value={input}
           onChange={(e) => setInput(e.target.value)}
           className="w-full bg-[#1e293b] border border-slate-700 rounded-full py-4 pl-14 pr-12 text-lg text-white focus:ring-2 focus:ring-blue-500/50 outline-none shadow-2xl transition-all hover:bg-slate-800"
           placeholder="Tìm kiếm hoặc hỏi AI..."
           autoFocus
         />
         <button 
            type="submit" 
            disabled={!input.trim()}
            className="absolute right-4 top-1/2 -translate-y-1/2 p-2 bg-blue-600 rounded-full text-white hover:bg-blue-500 disabled:opacity-0 transition-all"
         >
           <SendIcon className="w-5 h-5" />
         </button>
      </form>

      <div className="flex gap-4 justify-center text-sm">
         <button 
          onClick={() => { setProvider(ModelProvider.MANUAL); setCurrentPage('home'); }} 
          className="px-4 py-2 rounded-lg border border-slate-700 text-slate-400 hover:border-slate-600 transition-colors"
         >
           Tìm kiếm Web
         </button>
         <button 
          onClick={() => { setProvider(ModelProvider.GEMINI); setCurrentPage('chat'); }}
          className="px-4 py-2 rounded-lg border border-slate-700 text-slate-400 hover:border-slate-600 transition-colors"
         >
           Trò chuyện AI
         </button>
      </div>
    </div>
  );
};

const SearchPage = () => {
  const { messages, isLoading, activeTab, handleSummarize } = useSearch();
  const lastModelMessage = [...messages].reverse().find(m => m.role === 'model' && m.provider === ModelProvider.MANUAL);
  const lastUserMessage = [...messages].reverse().find(m => m.role === 'user');

  if (isLoading) {
    return (
      <div className="w-full max-w-5xl space-y-4">
        <div className="h-8 bg-slate-800 rounded w-1/3 shimmer mb-6"></div>
        {[1,2,3].map(i => (
           <div key={i} className="bg-[#1e293b]/50 p-4 rounded-xl border border-slate-700/50">
             <div className="h-4 bg-slate-700 rounded w-3/4 shimmer mb-2"></div>
             <div className="h-4 bg-slate-700 rounded w-full shimmer"></div>
           </div>
        ))}
      </div>
    );
  }

  if (!lastModelMessage) return <div className="text-slate-500">Chưa có kết quả tìm kiếm.</div>;

  return (
     <div className="w-full max-w-5xl animate-fade-in-up">
        {activeTab === 'all' && (
          <div className="mb-8">
            {lastModelMessage.summary ? (
              <div className="p-6 rounded-2xl bg-[#1e293b] border border-indigo-500/30 shadow-lg relative overflow-hidden group">
                 <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-indigo-500 to-purple-500"></div>
                 <div className="flex items-center gap-2 mb-4">
                    <SparklesIcon className="w-5 h-5 text-indigo-400" />
                    <span className="text-indigo-200 font-semibold text-sm uppercase tracking-wider">Tổng quan AI</span>
                 </div>
                 <MarkdownContent content={lastModelMessage.summary} />
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-[#1e293b]/50 border border-slate-800 flex items-center justify-between">
                 <div>
                   <h3 className="text-white font-medium mb-1">Muốn câu trả lời nhanh?</h3>
                   <p className="text-sm text-slate-400">Nhận tóm tắt kết quả tìm kiếm từ AI.</p>
                 </div>
                 <button 
                   onClick={() => lastModelMessage && lastModelMessage.sources && handleSummarize(lastModelMessage.id, lastUserMessage?.content || "", lastModelMessage.sources)}
                   disabled={lastModelMessage.isSummarizing}
                   className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                 >
                   {lastModelMessage.isSummarizing ? (
                     <>
                       <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                       Đang suy nghĩ...
                     </>
                   ) : (
                     <>
                       <SparklesIcon className="w-4 h-4" />
                       Tạo tóm tắt
                     </>
                   )}
                 </button>
              </div>
            )}
          </div>
        )}

        <div className="text-xs text-slate-500 mb-4 px-1">
           {lastModelMessage.content.startsWith("Found") 
             ? lastModelMessage.content.replace("Found", "Tìm thấy").replace("results", "kết quả").replace("seconds", "giây") 
             : "Kết quả tìm kiếm"}
        </div>

        {activeTab === 'images' ? (
           <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {lastModelMessage.sources?.map((source, idx) => source.image && (
                 <a key={idx} href={source.uri} target="_blank" rel="noreferrer" className="group relative aspect-square bg-slate-800 rounded-xl overflow-hidden border border-slate-700/50 hover:border-blue-500 transition-all">
                    <img src={source.image} alt={source.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    <div className="absolute inset-x-0 bottom-0 bg-black/60 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                       <p className="text-xs text-white truncate">{source.title}</p>
                    </div>
                 </a>
              ))}
              {(!lastModelMessage.sources?.some(s => s.image)) && <p className="text-slate-400 col-span-full">Không tìm thấy hình ảnh nào.</p>}
           </div>
        ) : (
           <div className="flex flex-col gap-2">
              {lastModelMessage.sources?.map((source, idx) => (
                 <ResultCard key={idx} source={source} />
              ))}
              {(!lastModelMessage.sources || lastModelMessage.sources.length === 0) && (
                 <div className="text-center py-20 text-slate-500">
                    <p>Không tìm thấy kết quả.</p>
                 </div>
              )}
           </div>
        )}
     </div>
  );
};

const ChatPage = () => {
  const { messages, performSearch, isLoading, provider } = useSearch();
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatMessages = messages.filter(m => m.provider !== ModelProvider.MANUAL);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    performSearch(input, provider, 'all');
    setInput("");
  };

  return (
    <div className="w-full max-w-3xl flex flex-col h-[calc(100vh-160px)]">
       <div className="flex-1 overflow-y-auto space-y-6 pb-4">
          {chatMessages.length === 0 && (
             <div className="text-center text-slate-500 mt-20">
               <BrainIcon className="w-12 h-12 mx-auto mb-4 opacity-50" />
               <p>Bắt đầu trò chuyện với AI...</p>
             </div>
          )}
          {chatMessages.map((msg) => (
            <div key={msg.id} className={`flex w-full ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] p-4 rounded-2xl ${
                msg.role === 'user' 
                  ? 'bg-blue-600 text-white rounded-br-none' 
                  : 'bg-[#1e293b] text-slate-200 border border-slate-700 rounded-bl-none'
              }`}>
                {msg.role === 'model' ? <MarkdownContent content={msg.content} /> : <div className="whitespace-pre-wrap">{msg.content}</div>}
                
                {msg.thoughtProcess && (
                  <details className="mt-2 text-xs text-slate-500 border-t border-slate-700/50 pt-2 cursor-pointer">
                    <summary>Quá trình suy luận</summary>
                    <div className="mt-1 whitespace-pre-wrap font-mono bg-slate-900/50 p-2 rounded">{msg.thoughtProcess}</div>
                  </details>
                )}
                {/* Sources rendering logic if needed */}
              </div>
            </div>
          ))}
          {isLoading && (
             <div className="flex justify-start">
                <div className="bg-[#1e293b] p-4 rounded-2xl rounded-bl-none border border-slate-700 flex items-center gap-2">
                   <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></div>
                   <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce delay-100"></div>
                   <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce delay-200"></div>
                </div>
             </div>
          )}
          <div ref={messagesEndRef} />
       </div>

       <form onSubmit={handleSubmit} className="relative mt-4">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="w-full bg-[#1e293b] border border-slate-700 rounded-full py-4 pl-6 pr-14 text-white focus:ring-2 focus:ring-blue-500/50 outline-none shadow-lg"
            placeholder="Nhập tin nhắn..."
            autoFocus
          />
          <button 
             type="submit" 
             disabled={!input.trim() || isLoading}
             className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-blue-600 rounded-full text-white hover:bg-blue-500 disabled:opacity-50 transition-all"
          >
            <SendIcon className="w-5 h-5" />
          </button>
       </form>
    </div>
  );
};

const HistoryPage = () => {
  const { history, performSearch, setCurrentPage, setCurrentQuery, user } = useSearch();

  return (
    <div className="w-full max-w-2xl animate-fade-in">
       <div className="flex justify-between items-center mb-6">
         <h2 className="text-2xl font-bold text-white flex items-center gap-2">
           <HistoryIcon className="w-6 h-6 text-slate-400" />
           Lịch sử tìm kiếm
         </h2>
         {user && <span className="text-xs text-green-400 bg-green-400/10 px-2 py-1 rounded">Đồng bộ đám mây</span>}
       </div>
       <div className="space-y-2">
          {history.length === 0 && <p className="text-slate-500">Chưa có lịch sử.</p>}
          {history.map((item, idx) => (
            <div 
              key={idx} 
              onClick={() => {
                setCurrentQuery(item.query);
                performSearch(item.query, ModelProvider.MANUAL, 'all');
                setCurrentPage('search');
              }}
              className="p-4 bg-[#1e293b]/50 border border-slate-700/50 rounded-xl hover:bg-[#1e293b] hover:border-blue-500/50 cursor-pointer transition-all flex justify-between items-center group"
            >
               <span className="text-slate-200 font-medium group-hover:text-blue-400 transition-colors">{item.query}</span>
               <span className="text-xs text-slate-500">{new Date(item.timestamp).toLocaleString('vi-VN')}</span>
            </div>
          ))}
       </div>
    </div>
  );
};

// --- App Provider & Main ---

const AppProvider = ({ children }: { children?: React.ReactNode }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<SearchTab>('all');
  const [provider, setProvider] = useState<ModelProvider>(ModelProvider.MANUAL);
  const [openRouterModel, setOpenRouterModel] = useState<OpenRouterModel>(OpenRouterModel.R1_FREE);
  const [currentPage, setCurrentPage] = useState<Page>('home');
  const [currentQuery, setCurrentQuery] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    const saved = localStorage.getItem('searchHistory');
    return saved ? JSON.parse(saved) : [];
  });
  
  // Configuration State
  const [config, setConfig] = useState<AppConfig>(() => {
    const saved = localStorage.getItem('thazh_config');
    return saved ? JSON.parse(saved) : {
      thazhClientId: '',
      thazhClientSecret: '',
      cloudinaryCloudName: 'daxqyqsdm',
      cloudinaryUploadPreset: '',
      cloudinaryApiKey: '765357525884126',
      cloudinaryApiSecret: 'HtvmAAZkAqhbYEPCclmjUUG2OjE'
    };
  });

  const updateConfig = (newConfig: AppConfig) => {
    setConfig(newConfig);
    localStorage.setItem('thazh_config', JSON.stringify(newConfig));
  };

  // Auth: Handle Callback code
  const hasHandledCode = useRef(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    
    if (code && !hasHandledCode.current && config.thazhClientId) {
       hasHandledCode.current = true;
       // Clear code from URL
       window.history.replaceState({}, document.title, window.location.pathname);
       
       exchangeCodeForToken(code, config.thazhClientId, config.thazhClientSecret, window.location.origin)
         .then(data => fetchUserInfo(data.access_token))
         .then(userData => {
           setUser(userData);
           // Try loading history from Cloudinary
           return loadFromCloudinary(userData.id, config.cloudinaryCloudName);
         })
         .then(cloudHistory => {
           if (cloudHistory && cloudHistory.length > 0) {
             setHistory(prev => {
                // Merge strategies could vary, here we just take the cloud or mix
                const combined = [...cloudHistory, ...prev].filter((v,i,a)=>a.findIndex(t=>(t.query===v.query))===i).sort((a,b) => b.timestamp - a.timestamp);
                return combined;
             });
           }
         })
         .catch(err => {
           console.error("Auth flow failed", err);
           alert("Đăng nhập thất bại: " + err.message);
         });
    }
  }, [config]);

  // Sync History to Local Storage
  useEffect(() => { 
    localStorage.setItem('searchHistory', JSON.stringify(history)); 
  }, [history]);

  // Sync History to Cloudinary (Debounced)
  useEffect(() => {
    if (user && config.cloudinaryCloudName && history.length > 0) {
      const timer = setTimeout(() => {
        saveToCloudinary(user.id, history, config.cloudinaryCloudName, config.cloudinaryUploadPreset, config.cloudinaryApiKey, config.cloudinaryApiSecret);
      }, 5000); // Save after 5 seconds of inactivity
      return () => clearTimeout(timer);
    }
  }, [history, user, config]);

  const addToHistory = (q: string) => {
    setHistory(prev => {
      const newHistory = [{ query: q, timestamp: Date.now() }, ...prev.filter(h => h.query !== q)].slice(0, 50);
      return newHistory;
    });
  };

  const login = () => {
    initiateLogin(config.thazhClientId, window.location.origin);
  };

  const logout = () => {
    setUser(null);
    setHistory([]); // Optionally clear history or keep local
    // In a real app, clear cookies/tokens
  };

  const performSearch = async (searchQuery: string, searchProvider: ModelProvider, searchTab: SearchTab) => {
    setIsLoading(true);
    setCurrentQuery(searchQuery);
    addToHistory(searchQuery);

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: searchQuery,
      timestamp: Date.now(),
      provider: searchProvider,
      tab: searchTab
    };
    setMessages(prev => [...prev, userMsg]);
    
    try {
      let result: SearchResult;
      const historyContext = messages.filter(m => m.provider === searchProvider).map(m => ({ role: m.role, content: m.content }));

      if (searchProvider === ModelProvider.MANUAL) {
        result = await performGoogleSearch(searchQuery, DEFAULT_GOOGLE_KEY, DEFAULT_GOOGLE_CX, searchTab);
      } else if (searchProvider === ModelProvider.OPENROUTER) {
        result = await performOpenRouterChat(searchQuery, openRouterModel, DEFAULT_OPENROUTER_KEY, historyContext);
      } else {
        result = await performGeminiSearch(searchQuery, GeminiModel.FLASH, historyContext);
      }

      const botMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        content: result.text,
        sources: result.sources,
        thoughtProcess: result.thoughtProcess,
        timestamp: Date.now(),
        provider: searchProvider,
        tab: searchTab
      };
      setMessages(prev => [...prev, botMsg]);

    } catch (error: any) {
       console.error(error);
       setMessages(prev => [...prev, {
         id: 'err-' + Date.now(),
         role: 'model',
         content: "Đã xảy ra lỗi khi xử lý yêu cầu.",
         timestamp: Date.now(),
         provider: searchProvider
       }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSummarize = async (msgId: string, userQuery: string, sources: SearchSource[]) => {
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, isSummarizing: true } : m));
    const summary = await summarizeSearchResults(userQuery, sources);
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, isSummarizing: false, summary } : m));
  };

  return (
    <SearchContext.Provider value={{
      messages, setMessages, history, addToHistory, performSearch, isLoading,
      provider, setProvider, openRouterModel, setOpenRouterModel,
      activeTab, setActiveTab, handleSummarize,
      currentPage, setCurrentPage, currentQuery, setCurrentQuery,
      user, login, logout, config, updateConfig, showSettings, setShowSettings
    }}>
      {children}
      <SettingsModal 
        isOpen={showSettings} 
        onClose={() => setShowSettings(false)} 
        config={config} 
        onSave={updateConfig} 
      />
    </SearchContext.Provider>
  );
};

const MainRouter = () => {
   const { currentPage } = useSearch();
   return (
     <Layout>
       {currentPage === 'home' && <HomePage />}
       {currentPage === 'search' && <SearchPage />}
       {currentPage === 'chat' && <ChatPage />}
       {currentPage === 'history' && <HistoryPage />}
     </Layout>
   );
};

export function App() {
  return (
    <AppProvider>
      <MainRouter />
    </AppProvider>
  );
}