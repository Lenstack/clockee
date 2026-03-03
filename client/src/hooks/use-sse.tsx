import { useEffect, useRef, useCallback } from "react";
import {
  useQuery,
  useQueryClient,
  type QueryKey,
  type UseQueryOptions,
} from "@tanstack/react-query";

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

export function sseResponseToAsyncIterable<TData>(
  response: Response,
): AsyncIterable<TData> {
  if (!response.body) throw new Error("Response has no body");
  return sseBodyToAsyncIterable<TData>(response.body);
}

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
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith("data:")) {
          const payload = trimmed.slice(5).trim();
          if (payload === "[DONE]") return;
          if (payload) {
            try {
              yield JSON.parse(payload) as TData;
            } catch {
              yield payload as unknown as TData;
            }
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

function toAsyncIterable<TData>(
  source: SSESource<TData>,
): AsyncIterable<TData> {
  if (Symbol.asyncIterator in (source as object)) {
    return source as AsyncIterable<TData>;
  }

  if (source instanceof Response) {
    return sseResponseToAsyncIterable<TData>(source);
  }

  const rs = source as ReadableStream<TData | Uint8Array>;
  return (async function* () {
    const reader = rs.getReader();

    try {
      const { done, value: firstChunk } = await reader.read();
      if (done) return;

      if (firstChunk instanceof Uint8Array) {
        reader.releaseLock();
        const { readable, writable } = new TransformStream<
          Uint8Array,
          Uint8Array
        >();
        const writer = writable.getWriter();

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
      } catch {}
    }
  })();
}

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

  const queryKeyRef = useRef(queryKey);
  queryKeyRef.current = queryKey;
  const stableQueryKey = JSON.stringify(queryKey);

  const emptyRef = useRef<TAccumulated>(
    initialData !== undefined ? initialData : ([] as unknown as TAccumulated),
  );

  useEffect(() => {
    if (initialData !== undefined) emptyRef.current = initialData;
  }, [initialData]);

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
    }
  }, [queryClient]);

  useEffect(() => {
    startStream();
    return () => {
      abortRef.current?.abort();
    };
  }, [stableQueryKey]);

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
