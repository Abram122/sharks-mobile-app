import { LogBox } from 'react-native';

// Suppress deprecated style/prop warnings coming from react-native-web/third-party UI libraries on web
LogBox.ignoreLogs([
  'shadow* style props are deprecated',
  'props.pointerEvents is deprecated',
  'expo-notifications: Android Push notifications',
]);

// Expo Router entry point — this file must exist at the root
// All navigation is handled by app/ directory files
import 'expo-router/entry';
