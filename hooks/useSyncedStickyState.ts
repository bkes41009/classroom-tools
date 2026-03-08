import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { cloudStateApi } from '../utils/cloudStateApi';

export const useSyncedStickyState = <T,>(key: string, defaultValue: T): [T, Dispatch<SetStateAction<T>>] => {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw !== null ? (JSON.parse(raw) as T) : defaultValue;
    } catch {
      return defaultValue;
    }
  });

  const readyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let isAlive = true;

    const hydrateFromCloud = async () => {
      const remote = await cloudStateApi.get<T>(key);
      if (!isAlive) return;
      if (remote !== null) {
        setValue(remote);
        try {
          window.localStorage.setItem(key, JSON.stringify(remote));
        } catch {
          // Ignore local cache write failures.
        }
      }
      readyRef.current = true;
    };

    hydrateFromCloud();
    return () => {
      isAlive = false;
    };
  }, [key]);

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Keep UI working even if localStorage is unavailable.
    }

    if (!readyRef.current) return;

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      cloudStateApi.set(key, value);
    }, 700);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [key, value]);

  return [value, setValue];
};
