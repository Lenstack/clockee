import { useEffect, useRef } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";

type UseSSEQueryOptions<T> = {
  queryKey: QueryKey;
  streamFn: (signal: AbortSignal) => Promise<Response>;
  onMessage: (data: T, oldData: any) => any;
  enabled?: boolean;
  reconnect?: boolean;
};

export function useSSEQuery<T>({
  queryKey,
  streamFn,
  onMessage,
  enabled = true,
  reconnect = false,
}: UseSSEQueryOptions<T>) {
  const queryClient = useQueryClient();
  const abortRef = useRef<AbortController | null>(null);
  const retryTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled) return;

    let isActive = true;

    const connect = async () => {
      abortRef.current = new AbortController();

      try {
        const response = await streamFn(abortRef.current.signal);

        if (!response.body) return;

        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";

        while (isActive) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split("\n\n");
          buffer = events.pop() || "";

          for (const event of events) {
            const dataLine = event
              .split("\n")
              .find((line) => line.startsWith("data:"));

            if (!dataLine) continue;

            const json = dataLine.replace(/^data:\s*/, "");
            const parsed: T = JSON.parse(json);

            queryClient.setQueryData(queryKey, (oldData: any) =>
              onMessage(parsed, oldData),
            );
          }
        }
      } catch (error) {
        if (reconnect && isActive) {
          retryTimeout.current = setTimeout(connect, 3000);
        }
      }
    };

    connect();

    return () => {
      isActive = false;
      abortRef.current?.abort();
      if (retryTimeout.current) clearTimeout(retryTimeout.current);
    };
  }, [enabled, reconnect, queryClient, queryKey, streamFn, onMessage]);
}
