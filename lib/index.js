const { program } = require('commander');

const { version } = require('../package');

program
  .storeOptionsAsProperties(false)
  .passCommandToAction(false)
  .name('esenv')
  .version(version);

program
  .command('config <namespace>')// [key] [value]')
  .description('get or set minimal configuration for the provided namespace')
  .action(console.log);

program.parse(process.argv);
