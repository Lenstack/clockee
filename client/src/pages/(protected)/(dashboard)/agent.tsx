import { LanguageCombobox } from "@/components/language-combobox";
import { ModelCombobox } from "@/components/model-combobox";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { entities } from "@/generated/client";
import { useInfiniteGetAgentKnowledge } from "@/hooks/use-agents";
import {
  ArrowLeft,
  Bot,
  CircleAlert,
  FlaskConical,
  GraduationCap,
  PencilRuler,
  RefreshCcw,
  Search,
  Send,
  ShieldCheck,
  Wrench,
  X,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";

const DEFAULT_TAB = "agent";

export const AgentDetailsPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get("tab") ?? DEFAULT_TAB;

  const handleTabChange = (value: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", value);
        return next;
      },
      { replace: true },
    );
  };

  const {
    data: resKnowledge,
    fetchNextPage: fetchNextPageKnowledge,
    hasNextPage: hasNextPageKnowledge,
    isFetchingNextPage: isFetchingNextPageKnowledge,
    isLoading: isLoadingKnowledge,
    isError: isErrorKnowledge,
  } = useInfiniteGetAgentKnowledge(10);

  const knowledge =
    resKnowledge?.pages.flatMap((resKnowledge) => resKnowledge.items) ?? [];

  const renderKnowledgeItem = (agent: entities.Agent) => (
    <Item variant="outline" className="bg-card">
      <ItemContent>
        <ItemTitle>{agent.KnowledgeBases}</ItemTitle>
        <ItemDescription>{agent.KnowledgeBases}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button variant="secondary" size="icon-sm">
          <X className="h-4 w-4" />
        </Button>
      </ItemActions>
    </Item>
  );

  const renderToolItem = (agent: entities.Agent) => (
    <Item variant="outline" className="bg-card">
      <ItemContent>
        <ItemTitle>{agent.Tools}</ItemTitle>
        <ItemDescription>{agent.Tools}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button variant="secondary" size="icon-sm">
          <X className="h-4 w-4" />
        </Button>
      </ItemActions>
    </Item>
  );

  const renderSkeleton = () => (
    <Item variant="outline" className="bg-card">
      <ItemMedia>
        <Skeleton className="size-8" />
      </ItemMedia>
      <ItemContent className="grid gap-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-32" />
      </ItemContent>
    </Item>
  );

  const renderEmpty = () => (
    <Item variant="outline" className="bg-card">
      <ItemMedia variant="icon">
        <Send className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>No items</ItemTitle>
        <ItemDescription>You currently have no items.</ItemDescription>
      </ItemContent>
    </Item>
  );

  const renderError = () => (
    <Item variant="outline" className="bg-card">
      <ItemMedia variant="icon">
        <CircleAlert className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>Error loading items</ItemTitle>
        <ItemDescription>Please try again later.</ItemDescription>
      </ItemContent>
    </Item>
  );

  return (
    <div className="space-y-4">
      <Tabs value={activeTab} onValueChange={handleTabChange} className="p-4">
        <ScrollArea className="w-96 md:w-full h-12">
          <TabsList>
            <Button variant="ghost" onClick={() => navigate(-1)}>
              <ArrowLeft className="w-4 h-4" />
              Go Back
            </Button>
            <TabsTrigger value="agent">
              <Bot className="w-4 h-4" />
              Agent
            </TabsTrigger>
            <TabsTrigger value="knowledge">
              <GraduationCap className="w-4 h-4" />
              Knowledge
            </TabsTrigger>
            <TabsTrigger value="tools">
              <Wrench className="w-4 h-4" />
              Tools
            </TabsTrigger>
            <TabsTrigger value="widget">
              <PencilRuler className="w-4 h-4" />
              Widget
            </TabsTrigger>
            <TabsTrigger value="security">
              <ShieldCheck className="w-4 h-4" />
              Security
            </TabsTrigger>
            <TabsTrigger value="test">
              <FlaskConical className="w-4 h-4" />
              Test
            </TabsTrigger>
          </TabsList>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
        <TabsContent value="agent" className="flex flex-col gap-4 pt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <Card>
              <CardContent>
                <FieldSet>
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="system-prompt">
                        System Prompt
                      </FieldLabel>
                      <Textarea
                        id="system-prompt"
                        autoComplete="off"
                        placeholder="ex. You are an expert ..."
                      />
                      <FieldDescription>
                        The instructions for the agent do.
                      </FieldDescription>
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="first-message">
                        First Message
                      </FieldLabel>
                      <Textarea
                        id="first-message"
                        autoComplete="off"
                        placeholder="ex. Hello, How can i help you today?"
                      />
                      <FieldDescription>
                        The first message the agent will say. If its empty, the
                        agent wait for the user start the conversation.
                      </FieldDescription>
                    </Field>
                  </FieldGroup>
                </FieldSet>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <FieldSet>
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="languages">Languages</FieldLabel>
                      <LanguageCombobox />
                      <FieldDescription>
                        The languages the agent can speak.
                      </FieldDescription>
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="model">Model</FieldLabel>
                      <ModelCombobox />
                      <FieldDescription>
                        The instructions for the agent do.
                      </FieldDescription>
                    </Field>
                  </FieldGroup>
                </FieldSet>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        <TabsContent value="knowledge" className="flex flex-col gap-4 pt-4">
          <div className="flex justify-between items-center gap-4">
            <InputGroup>
              <InputGroupInput placeholder="Search knowledge..." />
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
            </InputGroup>
            <Button variant="outline">
              <GraduationCap className="w-4 h-4" />
              Upload Knowledge
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {isLoadingKnowledge
              ? renderSkeleton()
              : isErrorKnowledge
                ? renderError()
                : knowledge?.length === 0
                  ? renderEmpty()
                  : knowledge.map((knowledge) =>
                      renderKnowledgeItem(knowledge),
                    )}
          </div>
          {hasNextPageKnowledge && (
            <div className="flex justify-center items-center">
              <Button
                onClick={() => fetchNextPageKnowledge()}
                disabled={isFetchingNextPageKnowledge}
                variant="outline"
                size="icon-lg"
                className="rounded-full"
              >
                <RefreshCcw
                  className={`w-4 h-4 transition-transform duration-500 ${isFetchingNextPageKnowledge ? "animate-spin" : ""}`}
                />
              </Button>
            </div>
          )}
        </TabsContent>
        <TabsContent value="tools" className="flex flex-col gap-4 pt-4">
          <div className="flex justify-between items-center gap-4">
            <InputGroup>
              <InputGroupInput placeholder="Search tools..." />
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
            </InputGroup>
            <Button variant="outline">
              <Wrench className="w-4 h-4" />
              Add Tools
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {isLoadingKnowledge
              ? renderSkeleton()
              : isErrorKnowledge
                ? renderError()
                : knowledge?.length === 0
                  ? renderEmpty()
                  : knowledge.map((knowledge) => renderToolItem(knowledge))}
          </div>
          {hasNextPageKnowledge && (
            <div className="flex justify-center items-center">
              <Button
                onClick={() => fetchNextPageKnowledge()}
                disabled={isFetchingNextPageKnowledge}
                variant="outline"
                size="icon-lg"
                className="rounded-full"
              >
                <RefreshCcw
                  className={`w-4 h-4 transition-transform duration-500 ${isFetchingNextPageKnowledge ? "animate-spin" : ""}`}
                />
              </Button>
            </div>
          )}
        </TabsContent>
        <TabsContent value="widget" className="flex flex-col gap-4 pt-4">
          <div></div>
        </TabsContent>
        <TabsContent value="security" className="flex flex-col gap-4 pt-4">
          <div></div>
        </TabsContent>
        <TabsContent value="test" className="flex flex-col gap-4 pt-4">
          <div></div>
        </TabsContent>
      </Tabs>
    </div>
  );
};
