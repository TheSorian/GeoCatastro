/* eslint-env jest */
global.__DEV__ = true;

// AsyncStorage 2.x lanza si no encuentra el módulo nativo. En Jest no
// existe, así que se sustituye por un almacén en memoria.
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map();
  return {
    __esModule: true,
    default: {
      getItem: async (key) => (store.has(key) ? store.get(key) : null),
      setItem: async (key, value) => {
        store.set(key, value);
      },
      removeItem: async (key) => {
        store.delete(key);
      },
      clear: async () => store.clear(),
      getAllKeys: async () => [...store.keys()],
      multiRemove: async (keys) => keys.forEach((k) => store.delete(k)),
    },
  };
});
