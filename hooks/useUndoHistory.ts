/**
 * useUndoHistory：通用的 Undo 歷史紀錄 Hook
 * 每個模組獨立使用，保留最近 N 步
 */
import { useRef, useCallback } from 'react';

const MAX_HISTORY = 20;

export function useUndoHistory<T>() {
  const stackRef = useRef<string[]>([]);

  /** 儲存當前狀態快照 */
  const pushState = useCallback((state: T) => {
    const snapshot = JSON.stringify(state);
    stackRef.current.push(snapshot);
    if (stackRef.current.length > MAX_HISTORY) {
      stackRef.current.shift();
    }
  }, []);

  /** 取回上一步狀態，若無則回傳 null */
  const popState = useCallback((): T | null => {
    if (stackRef.current.length === 0) return null;
    const snapshot = stackRef.current.pop()!;
    return JSON.parse(snapshot) as T;
  }, []);

  /** 檢查是否有可還原的紀錄 */
  const canUndo = useCallback(() => stackRef.current.length > 0, []);

  /** 清空歷史 */
  const clearHistory = useCallback(() => {
    stackRef.current = [];
  }, []);

  return { pushState, popState, canUndo, clearHistory };
}
