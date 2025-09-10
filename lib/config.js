const Configstore = require('configstore');

const { name: packageName } = require('../package');

function config(namespace, key, value) {
  if (!namespace) {
    printHelp();
    return;
  }

  const congfigInstance = new Configstore(packageName);

  if (value)
    congfigInstance.set(`${namespace}.minimalConfig.${key}`, value);
  else
    console.info(congfigInstance.get(`${namespace}.minimalConfig.${key}`));
}

function printHelp() {
  console.info(`Usage: ${process.argv[0]}`);
}

module.exports = config;
