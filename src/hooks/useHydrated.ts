import { useEffect, useState } from 'react';
import { useSettings } from '@/store/settings';

/** True once the saved settings have been read from the device, so a first-run flag is never judged too early. */
export function useSettingsHydrated() {
  const [h, setH] = useState(useSettings.persist.hasHydrated());
  useEffect(() => {
    const unsub = useSettings.persist.onFinishHydration(() => setH(true));
    setH(useSettings.persist.hasHydrated());
    return unsub;
  }, []);
  return h;
}
