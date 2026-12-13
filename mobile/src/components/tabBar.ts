import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const TAB_BAR_HEIGHT = 74;

export function useTabBarBottom() {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom - 8, 12);
}

export function useTabBarSpace() {
  return useTabBarBottom() + TAB_BAR_HEIGHT + 12;
}
