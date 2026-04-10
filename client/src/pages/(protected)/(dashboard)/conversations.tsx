/**
 * Conversations Page
 * 
 * Phase 3: Migrated from old/src/pages/(protected)/(dashboard)/conversations.tsx
 * Conversations list and chat view
 * 
 * TODO: Replace with real data and actions
 */

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@/components/ui/item';
import { Skeleton } from '@/components/ui/skeleton';
import { useConversations } from '@/hooks/use-conversations';
import { ChatContainer } from '@/containers/conversations/chat-container';
import {
  MessageSquare,
  RefreshCcw,
  Search,
  Send,
  User,
} from 'lucide-react';
import { useState } from 'react';
import { Input } from '@/components/ui/input';

/**
 * Conversations page component
 * 
 * Displays list of conversations with chat view
 */
export const ConversationsPage = () => {
  const {
    data: conversations,
    selectedConversation,
    isLoading,
    selectConversation,
    unSelectConversation,
    refresh,
  } = useConversations();
  const [searchQuery, setSearchQuery] = useState('');

  const filteredConversations = conversations.filter(conv =>
    conv.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    conv.contactName?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // If a conversation is selected, show chat view
  if (selectedConversation) {
    return (
      <div className="h-[calc(100vh-theme(spacing.16))]">
        <ChatContainer
          conversation={selectedConversation}
          unSelectConversation={unSelectConversation}
        />
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Conversations</h1>
          <p className="text-sm text-muted-foreground">
            Manage and respond to customer conversations
          </p>
        </div>
        <Button onClick={refresh} variant="outline" size="icon">
          <RefreshCcw className="h-4 w-4" />
        </Button>
      </div>

      {/* Search */}
      <div className="max-w-sm flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button size="icon">
          <Send className="h-4 w-4" />
        </Button>
      </div>

      {/* Conversations List */}
      <div className="grid grid-cols-1 gap-4">
        {isLoading ? (
          // Loading skeletons
          Array.from({ length: 5 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                </div>
              </CardHeader>
            </Card>
          ))
        ) : filteredConversations.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center text-muted-foreground">
              <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No conversations found. Start a new conversation to begin.</p>
            </CardContent>
          </Card>
        ) : (
          filteredConversations.map((conv) => (
            <Item
              key={conv.id}
              variant="outline"
              className="bg-card cursor-pointer hover:bg-accent"
              onClick={() => selectConversation(conv.id)}
            >
              <ItemMedia variant="icon">
                <User className="w-6 h-6" />
              </ItemMedia>
              <ItemContent>
                <ItemTitle className="flex items-center gap-2">
                  {conv.title}
                  {conv.unreadCount ? (
                    <span className="inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground text-xs px-2 py-0.5">
                      {conv.unreadCount}
                    </span>
                  ) : null}
                </ItemTitle>
                <ItemDescription>
                  {conv.contactName} • {conv.channel} •{' '}
                  {conv.lastMessageAt
                    ? new Date(conv.lastMessageAt).toLocaleDateString()
                    : 'No messages'}
                </ItemDescription>
                {conv.lastMessage && (
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-1">
                    {conv.lastMessage}
                  </p>
                )}
              </ItemContent>
            </Item>
          ))
        )}
      </div>
    </div>
  );
};

export default ConversationsPage;
