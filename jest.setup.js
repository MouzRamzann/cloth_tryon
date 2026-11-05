/* global jest */
// Global test setup. Skia's own jest setup is listed separately in jest.config.js.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
