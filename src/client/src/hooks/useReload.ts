import { useCallback, useState } from "react";

// A counter for refetching. Put reloadCount in an effect's deps, and call reload to fetch again.
// reload keeps its identity, so it can go straight into an effect or a socket listener.
export function useReload(): [number, () => void] {
  const [reloadCount, setReloadCount] = useState(0);

  const reload = useCallback(() => {
    setReloadCount((count) => {
      return count + 1;
    });
  }, []);

  return [reloadCount, reload];
}
