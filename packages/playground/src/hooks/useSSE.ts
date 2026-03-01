import { useEffect, useRef, useCallback } from "react";

type SSEHandler = (event: Record<string, unknown>) => void;

export function useSSE(onMessage: SSEHandler): void {
  const handlerRef = useRef(onMessage);
  handlerRef.current = onMessage;

  const reconnectAttempt = useRef(0);
  const maxDelay = 30_000;

  const connect = useCallback(() => {
    const es = new EventSource("/api/sse");

    es.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        handlerRef.current(data);
        reconnectAttempt.current = 0;
      } catch {
        // ignore parse errors
      }
    };

    es.onerror = () => {
      es.close();
      const delay = Math.min(1000 * 2 ** reconnectAttempt.current, maxDelay);
      reconnectAttempt.current++;
      setTimeout(connect, delay);
    };

    return es;
  }, []);

  useEffect(() => {
    const es = connect();
    return () => es.close();
  }, [connect]);
}
