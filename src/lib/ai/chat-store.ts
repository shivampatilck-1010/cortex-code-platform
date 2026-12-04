export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  isStreaming?: boolean;
}

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'welcome',
    sender: 'ai',
    text: 'Cortex Local Assistant (Qwen3.5-2B & Qwen3.5-0.8B) runs 100% in your browser. Ask to generate, explain, debug, or refactor code.',
  },
];

let chatStoreMessages: ChatMessage[] = [...INITIAL_CHAT_MESSAGES];
const chatStoreListeners = new Set<(messages: ChatMessage[]) => void>();

export function getChatStoreMessages(): ChatMessage[] {
  return chatStoreMessages;
}

export function updateChatStore(updater: (prev: ChatMessage[]) => ChatMessage[]): void {
  chatStoreMessages = updater(chatStoreMessages);
  for (const listener of chatStoreListeners) {
    listener(chatStoreMessages);
  }
}

export function subscribeChatStore(listener: (messages: ChatMessage[]) => void): () => void {
  chatStoreListeners.add(listener);
  listener(chatStoreMessages);
  return () => {
    chatStoreListeners.delete(listener);
  };
}

export function resetChatStoreForTesting(): void {
  chatStoreMessages = [...INITIAL_CHAT_MESSAGES];
  for (const listener of chatStoreListeners) {
    listener(chatStoreMessages);
  }
}
