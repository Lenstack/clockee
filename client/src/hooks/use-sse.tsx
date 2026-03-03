import { useEffect, useRef, useCallback } from "react";
import {
  useQuery,
  useQueryClient,
  type QueryKey,
  type UseQueryOptions,
} from "@tanstack/react-query";

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * Anything a streamFactory can return:
 *  - AsyncIterable<T>           → typed SDK streams (your private API, openai, etc.)
 *  - ReadableStream<T>          → typed web streams
 *  - ReadableStream<Uint8Array> → raw fetch body  (auto-parsed as SSE)
 *  - Response                   → raw fetch response (auto-parsed as SSE)
 */
export type SSESource<TData> =
  | AsyncIterable<TData>
  | ReadableStream<TData>
  | ReadableStream<Uint8Array>
  | Response;

export type SSEStreamFactory<TData> = () => Promise<SSESource<TData>>;

export interface UseSSEOptions<TData, TAccumulated = TData[]> {
  queryKey: QueryKey;
  streamFactory: SSEStreamFactory<TData>;
  accumulator?: (prev: TAccumulated, chunk: TData) => TAccumulated;
  initialData?: TAccumulated;
  onChunk?: (chunk: TData) => void;
  onComplete?: () => void;
  onError?: (err: unknown) => void;
  queryOptions?: Omit<
    UseQueryOptions<TAccumulated, Error, TAccumulated, QueryKey>,
    "queryKey" | "queryFn" | "initialData"
  >;
}

export interface UseSSEResult<TAccumulated> {
  data: TAccumulated | undefined;
  isStreaming: boolean;
  isError: boolean;
  error: Error | null;
  restart: () => void;
}

// ─── SSE text/event-stream parser ─────────────────────────────────────────────

/**
 * Wraps a fetch() call so its raw SSE byte stream is parsed and each
 * `data:` payload is JSON-decoded into TData.
 *
 * @example
 * streamFactory: () =>
 *   parseFetchSSE<Notification>(() => fetch("/api/notifications/stream"))
 */
export async function parseFetchSSE<TData>(
  fetcher: () => Promise<Response>,
): Promise<AsyncIterable<TData>> {
  const response = await fetcher();
  if (!response.ok) {
    throw new Error(
      `SSE request failed: ${response.status} ${response.statusText}`,
    );
  }
  if (!response.body) throw new Error("SSE response has no body");
  return sseBodyToAsyncIterable<TData>(response.body);
}

/**
 * Converts a Response object into an AsyncIterable<TData> by parsing
 * the `text/event-stream` protocol line-by-line.
 *
 * @example
 * streamFactory: async () => {
 *   const res = await fetch("/api/stream");
 *   return sseResponseToAsyncIterable<Notification>(res);
 * }
 */
export function sseResponseToAsyncIterable<TData>(
  response: Response,
): AsyncIterable<TData> {
  if (!response.body) throw new Error("Response has no body");
  return sseBodyToAsyncIterable<TData>(response.body);
}

// ─── Internal helpers ──────────────────────────────────────────────────────────

async function* sseBodyToAsyncIterable<TData>(
  body: ReadableStream<Uint8Array>,
): AsyncIterable<TData> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? ""; // keep last incomplete line

      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith("data:")) {
          const payload = trimmed.slice(5).trim();
          if (payload === "[DONE]") return; // OpenAI-style terminator
          if (payload) {
            try {
              yield JSON.parse(payload) as TData;
            } catch {
              yield payload as unknown as TData; // non-JSON — yield raw
            }
          }
        }
        // Ignore event:, id:, retry:, comment lines (:)
      }
    }
  } finally {
    reader.releaseLock();
  }
}

function toAsyncIterable<TData>(
  source: SSESource<TData>,
): AsyncIterable<TData> {
  // 1. AsyncIterable — typed SDK streams, generator functions
  if (Symbol.asyncIterator in (source as object)) {
    return source as AsyncIterable<TData>;
  }

  // 2. Response — parse body as SSE
  if (source instanceof Response) {
    return sseResponseToAsyncIterable<TData>(source);
  }

  // 3. ReadableStream — could be typed ReadableStream<TData> or raw ReadableStream<Uint8Array>
  //    Peek at the first chunk to decide at runtime.
  const rs = source as ReadableStream<TData | Uint8Array>;
  return (async function* () {
    const reader = rs.getReader();

    try {
      const { done, value: firstChunk } = await reader.read();
      if (done) return;

      if (firstChunk instanceof Uint8Array) {
        // Raw bytes → SSE parser. Re-assemble via TransformStream so we don't
        // lose the first chunk we already pulled out.
        reader.releaseLock();
        const { readable, writable } = new TransformStream<
          Uint8Array,
          Uint8Array
        >();
        const writer = writable.getWriter();

        // Pipe: write first chunk, then drain the original stream
        (async () => {
          await writer.write(firstChunk as Uint8Array);
          const origReader = (source as ReadableStream<Uint8Array>).getReader();
          try {
            while (true) {
              const { done: d, value: v } = await origReader.read();
              if (d) break;
              await writer.write(v!);
            }
          } finally {
            origReader.releaseLock();
            writer.close();
          }
        })();

        yield* sseBodyToAsyncIterable<TData>(readable);
      } else {
        // Typed stream — yield first chunk, then drain
        yield firstChunk as TData;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          yield value as TData;
        }
      }
    } finally {
      try {
        reader.releaseLock();
      } catch {
        /* already released */
      }
    }
  })();
}

// ─── Hook ──────────────────────────────────────────────────────────────────────

export function useSSE<TData, TAccumulated = TData[]>({
  queryKey,
  streamFactory,
  accumulator,
  initialData,
  onChunk,
  onComplete,
  onError,
  queryOptions,
}: UseSSEOptions<TData, TAccumulated>): UseSSEResult<TAccumulated> {
  const queryClient = useQueryClient();
  const isStreamingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  // ── Stable refs for every value that would otherwise break useCallback deps ──
  // Serialise queryKey so the effect only re-fires when the key actually changes,
  // not because the caller passed a new array literal on every render.
  const queryKeyRef = useRef(queryKey);
  queryKeyRef.current = queryKey;
  const stableQueryKey = JSON.stringify(queryKey);

  const emptyRef = useRef<TAccumulated>(
    initialData !== undefined ? initialData : ([] as unknown as TAccumulated),
  );
  // Only update empty when initialData identity changes
  useEffect(() => {
    if (initialData !== undefined) emptyRef.current = initialData;
  }, [initialData]);

  // Keep callbacks in refs so they never appear in useCallback deps
  const accRef = useRef(
    accumulator ??
      ((prev: TAccumulated, chunk: TData) =>
        [...(prev as unknown as TData[]), chunk] as unknown as TAccumulated),
  );
  accRef.current =
    accumulator ??
    ((prev: TAccumulated, chunk: TData) =>
      [...(prev as unknown as TData[]), chunk] as unknown as TAccumulated);

  const onChunkRef = useRef(onChunk);
  onChunkRef.current = onChunk;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const streamFactoryRef = useRef(streamFactory);
  streamFactoryRef.current = streamFactory;

  // ── startStream is stable — reads everything via refs ───────────────────────
  const startStream = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const key = queryKeyRef.current;
    const empty = emptyRef.current;

    queryClient.setQueryData<TAccumulated>(key, empty);
    isStreamingRef.current = true;

    try {
      const source = await streamFactoryRef.current();
      const iterable = toAsyncIterable<TData>(source as SSESource<TData>);

      for await (const chunk of iterable) {
        if (controller.signal.aborted) break;
        queryClient.setQueryData<TAccumulated>(key, (prev) =>
          accRef.current(prev ?? empty, chunk),
        );
        onChunkRef.current?.(chunk);
      }

      if (!controller.signal.aborted) onCompleteRef.current?.();
    } catch (err) {
      if (!controller.signal.aborted) {
        onErrorRef.current?.(err);
      }
    } finally {
      isStreamingRef.current = false;
      // No invalidateQueries here — that would trigger a re-render → infinite loop
    }
  }, [queryClient]); // queryClient is stable; nothing else needed

  // ── Re-start only when the query key genuinely changes ──────────────────────
  useEffect(() => {
    startStream();
    return () => {
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stableQueryKey]); // intentionally omit startStream — it's always stable

  const empty = emptyRef.current;
  const query = useQuery<TAccumulated, Error, TAccumulated, QueryKey>({
    queryKey,
    queryFn: () => queryClient.getQueryData<TAccumulated>(queryKey) ?? empty,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
    initialData: empty,
    ...queryOptions,
  });

  return {
    data: query.data,
    isStreaming: isStreamingRef.current,
    isError: query.isError,
    error: query.error,
    restart: startStream,
  };
}
