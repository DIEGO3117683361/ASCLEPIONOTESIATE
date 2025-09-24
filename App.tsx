import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import NoteView from './components/NoteView';
import Welcome from './components/Welcome';
import { useConversations } from './hooks/useConversations';
import { MenuIcon, MicIcon, DocumentTextIcon } from './components/icons';
import { NoteType } from './types';

interface NoteTypeSelectorProps {
  onSelect: (type: NoteType) => void;
  onClose: () => void;
}

const NoteTypeSelector: React.FC<NoteTypeSelectorProps> = ({ onSelect, onClose }) => {
  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-md z-[100] flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white/60 backdrop-blur-xl border border-white/30 rounded-2xl shadow-xl w-full max-w-2xl p-8" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-2xl font-bold text-slate-800 text-center mb-6">Selecciona el tipo de nota</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <button onClick={() => onSelect('speech')} className="flex flex-col items-center justify-center p-8 border border-slate-200 bg-slate-50/50 rounded-lg hover:border-blue-400 hover:bg-blue-500/10 transition-all duration-200 text-center focus:outline-none focus:ring-2 focus:ring-blue-500">
            <MicIcon className="w-12 h-12 text-blue-600 mb-4"/>
            <h3 className="text-xl font-semibold text-slate-900">Discurso</h3>
            <p className="text-slate-500 mt-1 text-sm">Transcripción y resumen de voz estándar.</p>
          </button>
          <button onClick={() => onSelect('clinical-history')} className="flex flex-col items-center justify-center p-8 border border-slate-200 bg-slate-50/50 rounded-lg hover:border-green-500 hover:bg-green-500/10 transition-all duration-200 text-center focus:outline-none focus:ring-2 focus:ring-green-500">
            <DocumentTextIcon className="w-12 h-12 text-green-600 mb-4"/>
            <h3 className="text-xl font-semibold text-slate-900">Historia Clínica</h3>
            <p className="text-slate-500 mt-1 text-sm">Estructura una consulta médica en formato clínico.</p>
          </button>
        </div>
      </div>
    </div>
  );
};


function App() {
  const { conversations, isLoading, addConversation, updateConversation, deleteConversation } = useConversations();
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isNoteTypeSelectorOpen, setIsNoteTypeSelectorOpen] = useState(false);

  useEffect(() => {
    // Select the first conversation by default if one exists
    if (!isLoading && conversations.length > 0 && !selectedConversationId) {
      setSelectedConversationId(conversations[0].id);
    }
    // If the selected conversation is deleted, deselect it.
    if(selectedConversationId && !conversations.find(c => c.id === selectedConversationId)){
        setSelectedConversationId(conversations.length > 0 ? conversations[0].id : null);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations, isLoading]);

  const openNoteTypeSelector = () => {
    setIsNoteTypeSelectorOpen(true);
  };

  const handleCreateConversation = (type: NoteType) => {
    const newId = addConversation(type);
    setSelectedConversationId(newId);
    setIsNoteTypeSelectorOpen(false);
    if (!isSidebarOpen) {
      setIsSidebarOpen(true);
    }
  };
  
  const handleDeleteConversation = (id: string) => {
    deleteConversation(id);
    if (selectedConversationId === id) {
      setSelectedConversationId(conversations.length > 1 ? conversations.filter(c => c.id !== id)[0].id : null);
    }
  };

  const selectedConversation = conversations.find(c => c.id === selectedConversationId);

  return (
    <div className="h-screen text-slate-800 antialiased flex">
      {isNoteTypeSelectorOpen && (
          <NoteTypeSelector 
              onSelect={handleCreateConversation}
              onClose={() => setIsNoteTypeSelectorOpen(false)}
          />
      )}
      
      {/* Backdrop for mobile sidebar */}
      {isSidebarOpen && (
        <div 
          onClick={() => setIsSidebarOpen(false)} 
          className="fixed inset-0 bg-black/30 z-40 md:hidden"
          aria-hidden="true"
        ></div>
      )}
      
      <Sidebar
        conversations={conversations}
        activeConversationId={selectedConversationId}
        onSelectConversation={setSelectedConversationId}
        onNewConversation={openNoteTypeSelector}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />
      <main className={`flex-1 flex flex-col h-full transition-all duration-300 ease-in-out ${isSidebarOpen ? 'md:ml-80' : 'ml-0'}`}>
        {!isSidebarOpen && (
            <button
                onClick={() => setIsSidebarOpen(true)}
                className="fixed top-6 left-6 z-40 p-2 bg-white/80 backdrop-blur-sm rounded-full text-slate-800 shadow-md hover:bg-slate-200 transition-all"
                aria-label="Abrir menú"
            >
                <MenuIcon className="w-6 h-6" />
            </button>
        )}
        {isLoading ? (
          <div className="flex items-center justify-center h-full text-slate-600">Cargando...</div>
        ) : selectedConversation ? (
          <NoteView
            key={selectedConversation.id}
            conversation={selectedConversation}
            updateConversation={updateConversation}
            deleteConversation={handleDeleteConversation}
          />
        ) : (
          <Welcome onNewNote={openNoteTypeSelector} />
        )}
      </main>
    </div>
  );
}

export default App;