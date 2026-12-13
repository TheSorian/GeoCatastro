module.exports = {
  requestPermissionsAsync: async () => ({ status: 'granted' }),
  scheduleNotificationAsync: async () => 'id',
  setNotificationHandler: () => {},
  getPermissionsAsync: async () => ({ status: 'granted' }),
  AndroidImportance: { DEFAULT: 3, HIGH: 4 },
};
