/**
 * useAutoSave：自動儲存至 localStorage（1 秒 debounce）
 */
import { useRef, useCallback, useState } from 'react';

const STORAGE_KEY = 'mgmt_class_assistant_v1';

export function useAutoSave() {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showSaved, setShowSaved] = useState(false);

  /** 觸發自動儲存（帶 1 秒防抖） */
  const triggerSave = useCallback((getData: () => any) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      try {
        const data = getData();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        // 顯示「已自動儲存」提示
        setShowSaved(true);
        setTimeout(() => setShowSaved(false), 2000);
      } catch (err) {
        console.warn('自動儲存失敗', err);
      }
    }, 1000);
  }, []);

  /** 立即儲存（不等 debounce） */
  const saveNow = useCallback((data: any) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      setShowSaved(true);
      setTimeout(() => setShowSaved(false), 2000);
    } catch (err) {
      console.warn('儲存失敗', err);
    }
  }, []);

  /** 從 localStorage 讀取 */
  const loadSaved = useCallback((): any | null => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  /** 清除存檔 */
  const clearSaved = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  return { triggerSave, saveNow, loadSaved, clearSaved, showSaved };
}

export { STORAGE_KEY };
