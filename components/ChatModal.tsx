import React, { useState, useRef, useEffect } from 'react';
import { Conversation, ChatMessage } from '../types';
import { askQuestionAboutNote } from '../services/aiProcessor';
import { XIcon, PaperAirplaneIcon, BrainCircuitIcon } from './icons';

interface ChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  conversation: Conversation;
  onHistoryUpdate: (newHistory: ChatMessage[]) => void;
}

const MAX_QUESTIONS = 5;

const ChatModal: React.FC<ChatModalProps> = ({ isOpen, onClose, conversation, onHistoryUpdate }) => {
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const chatHistory = conversation.chatHistory || [];
  const userQuestionsCount = chatHistory.filter(m => m.role === 'user').length;
  const questionsLeft = MAX_QUESTIONS - userQuestionsCount;

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, chatHistory]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isThinking || questionsLeft <= 0) return;

    setError(null);
    setIsThinking(true);
    const newUserMessage: ChatMessage = { role: 'user', content: input.trim() };
    const newHistory = [...chatHistory, newUserMessage];
    
    onHistoryUpdate(newHistory);
    setInput('');

    try {
      const answer = await askQuestionAboutNote(
        { 
          transcription: conversation.transcription!, 
          clinicalHistory: conversation.aiResults?.clinicalHistory 
        },
        newUserMessage.content
      );
      const newModelMessage: ChatMessage = { role: 'model', content: answer };
      onHistoryUpdate([...newHistory, newModelMessage]);
    } catch (err: any) {
      const errorMessageContent = err.message || "Ocurrió un error al contactar a la IA.";
      setError(errorMessageContent);
      const errorMessage: ChatMessage = { role: 'model', content: `Error: ${errorMessageContent}` };
      onHistoryUpdate([...newHistory, errorMessage]);
    } finally {
      setIsThinking(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div 
        className="bg-white/70 backdrop-blur-xl border border-white/30 rounded-2xl shadow-2xl w-full max-w-lg h-[80vh] max-h-[700px] flex flex-col transform transition-all duration-300 scale-95 opacity-0 animate-fade-in-scale"
        onClick={(e) => e.stopPropagation()}
        style={{ animationFillMode: 'forwards' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 flex-shrink-0">
          <div className="flex items-center gap-3">
            <BrainCircuitIcon className="w-6 h-6 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-800">Pregúntale a la IA sobre la nota</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-600">
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {chatHistory.map((msg, index) => (
            <div key={index} className={`flex items-end gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] px-4 py-2 rounded-2xl ${msg.role === 'user' ? 'bg-blue-500 text-white rounded-br-lg' : 'bg-slate-200 text-slate-800 rounded-bl-lg'}`}>
                <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
              </div>
            </div>
          ))}
          {isThinking && (
            <div className="flex justify-start">
               <div className="max-w-[80%] p-3 rounded-2xl bg-slate-200 text-slate-800 rounded-bl-lg">
                 <div className="flex items-center gap-2">
                    <span className="h-2 w-2 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                    <span className="h-2 w-2 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                    <span className="h-2 w-2 bg-blue-500 rounded-full animate-bounce"></span>
                 </div>
               </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="p-4 border-t border-slate-200 flex-shrink-0">
          {error && <p className="text-xs text-red-500 mb-2 text-center">{error}</p>}
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={questionsLeft > 0 ? 'Escribe tu pregunta...' : 'Has alcanzado el límite de preguntas.'}
              disabled={isThinking || questionsLeft <= 0}
              className="flex-1 w-full px-4 py-2 bg-slate-100 border-slate-200 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!input.trim() || isThinking || questionsLeft <= 0}
              className="p-3 bg-blue-600 text-white rounded-full hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors flex-shrink-0"
              aria-label="Enviar pregunta"
            >
              <PaperAirplaneIcon className="w-5 h-5" />
            </button>
          </form>
          <p className="text-xs text-slate-500 text-center mt-2">
            {questionsLeft} {questionsLeft === 1 ? 'pregunta restante' : 'preguntas restantes'}.
          </p>
        </div>
      </div>
      <style>{`
        @keyframes fade-in-scale {
          from { transform: scale(0.95); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        .animate-fade-in-scale {
          animation: fade-in-scale 0.2s ease-out;
        }
      `}</style>
    </div>
  );
};

export default ChatModal;