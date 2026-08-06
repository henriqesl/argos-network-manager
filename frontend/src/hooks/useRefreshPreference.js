import {
  useCallback,
  useState,
} from "react";


const DEFAULT_REFRESH_INTERVAL_SECONDS = 15;
const STORAGE_KEY = "argos-refresh-interval-seconds";

export const REFRESH_INTERVAL_OPTIONS = [
  15,
  30,
  60,
];


function getInitialRefreshInterval() {
  const storedValue = Number(
    localStorage.getItem(STORAGE_KEY),
  );

  return REFRESH_INTERVAL_OPTIONS.includes(storedValue)
    ? storedValue
    : DEFAULT_REFRESH_INTERVAL_SECONDS;
}


export function useRefreshPreference() {
  const [refreshIntervalSeconds, setStoredInterval] =
    useState(getInitialRefreshInterval);

  const setRefreshIntervalSeconds = useCallback(
    (value) => {
      const nextValue = Number(value);

      if (!REFRESH_INTERVAL_OPTIONS.includes(nextValue)) {
        return;
      }

      localStorage.setItem(
        STORAGE_KEY,
        String(nextValue),
      );
      setStoredInterval(nextValue);
    },
    [],
  );

  return {
    refreshIntervalSeconds,
    setRefreshIntervalSeconds,
  };
}
