
import { useState, useEffect, useCallback } from 'react';
import { Conversation, NoteType } from '../types';

const STORAGE_KEY = 'asclepio-notes-conversations';
function generateUUID() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  // Fallback si el navegador no soporta randomUUID
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    try {
      const storedConversations = localStorage.getItem(STORAGE_KEY);
      if (storedConversations) {
        const parsed = JSON.parse(storedConversations) as Conversation[];
        // Add default type for old conversations for backward compatibility
        const conversationsWithTypes = parsed.map(c => ({...c, type: c.type || 'speech' }));
        setConversations(conversationsWithTypes);
      }
    } catch (error) {
      console.error("Failed to load conversations from localStorage", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const saveConversations = useCallback((updatedConversations: Conversation[]) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedConversations));
    } catch (error) {
      console.error("Failed to save conversations to localStorage", error);
    }
  }, []);

  const addConversation = useCallback((type: NoteType) => {
    const newConversation: Conversation = {
  id: generateUUID(),
  name: type === 'speech' ? 'New Note' : 'New Clinical History',
  createdAt: new Date().toISOString(),
  type: type,
};

    const updatedConversations = [newConversation, ...conversations];
    setConversations(updatedConversations);
    saveConversations(updatedConversations);
    return newConversation.id;
  }, [conversations, saveConversations]);

  const updateConversation = useCallback((updated: Conversation) => {
    const updatedConversations = conversations.map(c => 
      c.id === updated.id ? updated : c
    );
    setConversations(updatedConversations);
    saveConversations(updatedConversations);
  }, [conversations, saveConversations]);

  const deleteConversation = useCallback((id: string) => {
    const updatedConversations = conversations.filter(c => c.id !== id);
    setConversations(updatedConversations);
    saveConversations(updatedConversations);
  }, [conversations, saveConversations]);

  return {
    conversations,
    isLoading,
    addConversation,
    updateConversation,
    deleteConversation,
  };
}