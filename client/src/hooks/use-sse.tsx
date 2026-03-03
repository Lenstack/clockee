import { useEffect, useRef } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";

type UseSSEQueryOptions<TData, TEvent = TData> = {
  queryKey: QueryKey;
  streamFn: () => Promise<Response>;
  transform?: (event: TEvent) => TData;
  mode?: "append" | "prepend" | "replace";
};

export function useSSEQuery<TData = any, TEvent = any>({
  queryKey,
  streamFn,
  transform,
  mode = "prepend",
}: UseSSEQueryOptions<TData, TEvent>) {
  const queryClient = useQueryClient();
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const abortController = new AbortController();
    abortRef.current = abortController;

    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
    const decoder = new TextDecoder();
    let buffer = "";

    async function start() {
      const response = await streamFn();

      if (!response.body) return;

      reader = response.body.getReader();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() || "";

        for (const chunk of chunks) {
          if (!chunk.startsWith("data:")) continue;

          const json = chunk.replace(/^data:\s*/, "");
          const parsed: TEvent = JSON.parse(json);
          const data = transform
            ? transform(parsed)
            : (parsed as unknown as TData);

          queryClient.setQueryData(queryKey, (old: any) => {
            if (mode === "replace") return data;

            const current = Array.isArray(old) ? old : [];

            if (mode === "append") return [...current, data];
            if (mode === "prepend") return [data, ...current];

            return old;
          });
        }
      }
    }

    start();

    return () => {
      abortController.abort();
      reader?.cancel();
    };
  }, [queryClient, queryKey, streamFn, transform, mode]);
}
