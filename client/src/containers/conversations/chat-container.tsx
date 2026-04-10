/**
 * Chat Container
 * 
 * Phase 3: Migrated from old/src/containers/conversations/chat.tsx
 * Wraps the Chat component with data loading and error handling
 * 
 * TODO: Replace mock data with real API calls
 */

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  ArrowLeft,
  ArrowUp,
  Paperclip,
  Mic,
  Bot,
  Cog,
  History,
} from 'lucide-react';
import { useConversations } from '@/hooks/use-conversations';
import type { Conversation, Message } from '@/types';

// Mock messages for UI testing
const MOCK_MESSAGES: Message[] = [
  {
    id: '1',
    role: 'assistant',
    content: 'Hello! How can I help you today?',
    createdAt: new Date().toISOString(),
  },
  {
    id: '2',
    role: 'user',
    content: 'Can you explain how this chat UI works?',
    createdAt: new Date().toISOString(),
  },
  {
    id: '3',
    role: 'assistant',
    content:
      'Sure. Messages are rendered from an array, and their alignment and styling change based on the role (user vs assistant).',
    createdAt: new Date().toISOString(),
  },
  {
    id: '4',
    role: 'user',
    content: 'That makes sense. Can I customize the styles?',
    createdAt: new Date().toISOString(),
  },
  {
    id: '5',
    role: 'assistant',
    content:
      'Yes. You can modify the Tailwind classes or extend them conditionally using your `cn` utility.',
    createdAt: new Date().toISOString(),
  },
];

interface ChatContainerProps {
  /** Currently selected conversation, null if none */
  conversation: Conversation | null;
  /** Callback to unselect conversation */
  unSelectConversation: () => void;
}

/**
 * Chat container component
 * 
 * Displays chat interface with messages and input
 */
export const ChatContainer = ({
  conversation,
  unSelectConversation,
}: ChatContainerProps) => {
  // Use mock messages for now
  // TODO: Replace with actual messages from conversation.messages
  const messages = MOCK_MESSAGES;

  const handleSend = () => {
    // TODO: Implement message sending
    console.log('[ChatContainer] Send message clicked');
  };

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4 border-b">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="rounded-full"
            onClick={unSelectConversation}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h2 className="text-base font-medium">{conversation?.channel || 'Chat'}</h2>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="rounded-full">
            <History className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" className="rounded-full">
            <Cog className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-6 overflow-y-auto px-4 py-6">
        {messages.map((message) => (
          <div
            key={message.id}
            className={cn(
              'flex max-w-3xl gap-3',
              message.role === 'user' && 'ml-auto flex-row-reverse',
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-medium">
              {message.role === 'assistant' ? 'AI' : 'U'}
            </div>

            <div
              className={cn(
                'rounded-lg px-4 py-3 text-sm leading-relaxed',
                message.role === 'assistant'
                  ? 'bg-secondary text-secondary-foreground'
                  : 'bg-foreground text-primary-foreground',
              )}
            >
              {message.content}
            </div>
          </div>
        ))}
      </div>

      {/* Input Bar */}
      <div className="px-4 py-6">
        <div className="flex items-center gap-2 rounded-full border px-3 py-2">
          <Button variant="outline" size="icon" className="rounded-full">
            <Bot className="h-4 w-4" />
          </Button>

          <Button variant="outline" size="icon" className="rounded-full">
            <Paperclip className="h-4 w-4" />
          </Button>

          <Input
            placeholder="Type / for commands"
            className="rounded-full border-0 focus-visible:ring-0 bg-background dark:bg-background"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleSend();
              }
            }}
          />

          <Button variant="outline" size="icon" className="rounded-full">
            <Mic className="h-4 w-4" />
          </Button>

          <Button size="icon" className="rounded-full" onClick={handleSend}>
            <ArrowUp className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};
