import React from 'react';
import { Conversation } from '../types';
import { PlusIcon, ChevronLeftIcon } from './icons';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  isOpen: boolean;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onClose: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ 
  conversations, 
  activeConversationId, 
  isOpen,
  onSelectConversation, 
  onNewConversation,
  onClose,
}) => {
  return (
    <aside className={`fixed inset-y-0 left-0 z-50 w-80 transform transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : '-translate-x-full'} md:inset-y-4 md:left-4 md:-translate-x-0 ${isOpen ? '' : 'md:-translate-x-[calc(100%+2rem)]'}`}>
      <div className="relative flex flex-col h-full bg-white/70 backdrop-blur-xl md:rounded-2xl shadow-2xl border-r border-white/30 md:border">
        <div className="p-4 border-b border-slate-900/10 flex justify-between items-center">
          <h1 className="text-xl font-bold text-slate-800">ASCLEPIO Notes</h1>
          <div className="flex items-center gap-2">
              <button
                onClick={onNewConversation}
                className="p-2 rounded-full hover:bg-black/10 text-slate-500 hover:text-slate-800 transition-colors"
                aria-label="Nueva Nota"
              >
                <PlusIcon className="w-5 h-5" />
              </button>
              <button
                onClick={onClose}
                className="p-2 rounded-full hover:bg-black/10 text-slate-500 hover:text-slate-800 transition-colors"
                aria-label="Cerrar menú"
              >
                <ChevronLeftIcon className="w-5 h-5" />
              </button>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto p-2">
          {conversations.length > 0 ? (
            <ul className="space-y-1">
              {conversations.map(convo => {
                const isActive = activeConversationId === convo.id;
                return (
                  <li key={convo.id}>
                    <button
                      onClick={() => onSelectConversation(convo.id)}
                      className={`w-full text-left p-3 rounded-lg ${
                        isActive 
                        ? 'bg-blue-500/10 text-blue-600' 
                        : 'text-slate-600 hover:bg-black/5'
                      } transition-all duration-200 truncate`}
                    >
                      <div className={`font-medium ${isActive ? 'font-semibold' : ''}`}>{convo.name}</div>
                      <div className={`text-xs ${isActive ? 'text-blue-500' : 'text-slate-500'}`}>
                        {new Date(convo.createdAt).toLocaleString('es-ES')}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="p-4 text-center text-slate-500 text-sm">
              Aún no hay notas. ¡Crea una para empezar!
            </div>
          )}
        </nav>
      </div>
    </aside>
  );
};

export default Sidebar;