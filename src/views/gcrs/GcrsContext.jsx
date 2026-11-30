import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { errorMessages, getOverview } from '../../service/gcrs/gcrsService';

// One place that knows the quarter, its months, and WHICH MONTH the person is looking at, so every
// Sales Reward screen shows the same month and the header can say where things stand.

const Ctx = createContext(null);
export const useGcrs = () => useContext(Ctx);

const KEY = 'gcrs.month';
const readStored = () => {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export function GcrsProvider({ children }) {
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState(null);
  const [chosen, setChosen] = useState(readStored());

  const reload = useCallback(async () => {
    try {
      setOverview(await getOverview());
      setError(null);
    } catch (err) {
      setError(errorMessages(err)[0]);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const months = useMemo(() => overview?.quarter.months || [], [overview]);
  // the remembered month only counts while it still belongs to the quarter
  const month = months.find((m) => m.value === chosen) ? chosen : months[0]?.value;

  const setMonth = useCallback((value) => {
    setChosen(value);
    try {
      sessionStorage.setItem(KEY, value);
    } catch {
      /* private window: the choice just isn't remembered */
    }
  }, []);

  const value = useMemo(() => ({ overview, error, month, months, setMonth, reload }), [overview, error, month, months, setMonth, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
