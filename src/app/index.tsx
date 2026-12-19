import { AppShell } from '@/shell/AppShell';
import { Onboarding } from '@/components/Onboarding';
import { useSettings } from '@/store/settings';
import { useSettingsHydrated } from '@/hooks/useHydrated';
import { View } from 'react-native';
import { useTheme } from '@/theme';

/** A new traveller starts on the first-run screens; once they are done or skipped, the app. */
export default function Home() {
  const { c } = useTheme();
  const hydrated = useSettingsHydrated();
  const onboarded = useSettings((s) => s.onboarded);
  if (!hydrated) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  return onboarded ? <AppShell /> : <Onboarding />;
}
