const tasks = {};
module.exports = {
  defineTask: (name, fn) => {
    tasks[name] = fn;
  },
  isTaskDefined: (name) => !!tasks[name],
  isTaskRegisteredAsync: async () => false,
};
