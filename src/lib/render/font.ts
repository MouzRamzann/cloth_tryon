import { matchFont, type SkFont } from '@shopify/react-native-skia';
import { Platform } from 'react-native';

/** System sans for text drawn into images (the credit). Null if no font is available. */
export function systemFont(size: number): SkFont | null {
  try {
    return matchFont({
      fontFamily: Platform.select({ ios: 'Helvetica Neue', default: 'sans-serif' }),
      fontSize: size,
      fontWeight: '500',
    });
  } catch {
    return null;
  }
}
