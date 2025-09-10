const childProcess = require('child_process');
const fs = require('fs');
const readline = require('readline');

fs.path = require('path');

const chalk = require('chalk');
const diff = require('diff');
const JSONParse = require('json-parse-safe');
const sha1 = require('sha1');

const [, , eslintfile] = process.argv;

const DELAY = 200;

async function compareFiles(fileA, fileB) {
  return await sum(fileA) === await sum(fileB);
}

async function createEslintFile(path) {
  const availableTypes = (await fs.promises.readdir(__dirname))
    .filter(name => name.endsWith('.eslintrc.json') && !name.startsWith('.'));
  let response = null;

  while (!(response > 0 && response <= availableTypes.length)) {
    // eslint-disable-next-line no-await-in-loop
    response = await prompt(`Select type :\n${
      availableTypes
        .map((name, index) => `${index + 1}: ${name.slice(0, -'.eslintrc.json'.length)}`)
        .join('\n')
    }\n`);
  }
  const file = fs.path.resolve(__dirname, availableTypes[response - 1]);

  await fs.promises.copyFile(file, path);
}

function endProcess(subprocess) {
  if (subprocess.exitCode !== null)
    return Promise.resolve(subprocess.exitCode);
  return new Promise(resolve => {
    subprocess.on('close', () => resolve(subprocess.exitCode));
  });
}

function endWatcher(watcher) {
  return new Promise(resolve => {
    watcher.on('close', resolve);
  });
}

async function executeAt(cb, ms) {
  await sleep(ms);
  return cb();
}

async function exists(path) {
  try {
    const stats = await fs.promises.stat(path);
    return stats;
  } catch (err) {
    if (err.code === 'ENOENT') return false;
    throw err;
  }
}

async function fixLineEnding(filepath, le = '\n') {
  const content = await fs.promises.readFile(filepath, 'utf8');
  const fixedContent = content
    .replace(/\r\r\n/gu, '\r\n')
    .replace(/\r\n/gu, '\r')
    .replace(/\r/gu, le);
  return fs.promises.writeFile(filepath, fixedContent);
}

async function getDistFile() {
  const filename = getDistFilename();

  if (!await exists(filename)) await createEslintFile(filename);
  return filename;
}

function getDistFilename() {
  if (eslintfile)
    return fs.path.resolve(eslintfile);
  return fs.path.resolve('.eslintrc.json');
}

async function getEslintType(distFile) {
  const fileContent = await fs.promises.readFile(distFile, 'utf8');
  const { error, value: fileValue } = JSONParse(fileContent);

  if (error) {
    const { message } = error;

    error.message = `\nUnable to parse your eslint config file\n${error.message}`;
    if ((/^Unexpected token , in JSON at position \d+$/u).test(message)) {
      const position = error.message.split(' ').pop();
      const lines = fileContent.slice(0, position).split('\n');
      const line = lines.length;
      const pos = lines.pop().length + 1;

      error.message += `\n    ${distFile}:${line}:${pos}`;
    }
    throw error;
  }

  if (fileValue.env.browser) {
    if (fileValue.env.node) return 'node-browser';
    if (fileValue.plugins.includes('react')) return 'react';
    throw new Error('Type de projet non pris en charge.');
  } else {
    if (fileValue.env.node) return 'node';
    throw new Error('Type de projet non pris en charge.');
  }
}

async function getLocalFile(distFile) {
  const type = await getEslintType(distFile);
  return fs.path.resolve(__dirname, `${type}.eslintrc.json`);
}

async function handleEvent({ currentHash, dest, event, filename, src }) {
  if (filename !== fs.path.basename(src) || event !== 'change') return currentHash;

  if (await sum(src) !== currentHash)
    await fixLineEnding(src);

  const hash = await sum(src);

  if (hash !== currentHash) {
    const srcContent = await fs.promises.readFile(src, 'utf8');
    const destContent = await fs.promises.readFile(dest, 'utf8');

    console.info(`\n\nfrom ${src}`);
    diff.diffLines(destContent, srcContent).forEach(writeDiff);
    await fs.promises.copyFile(src, dest);
  }

  return hash;
}

function meld(fileA, fileB) {
  const subprocess = childProcess.execFile(
    'C:\\Program Files (x86)\\Meld\\Meld.exe',
    [fileA, fileB],
    { cwd: 'C:\\Program Files (x86)\\Meld\\lib' }
  );
  return endProcess(subprocess);
}

async function merge(fileA, fileB) {
  await Promise.all([fileA, fileB].map(fixLineEnding));
  if (await compareFiles(fileA, fileB)) return;

  let response = 'y';

  while (response.toLowerCase() === 'y') {
    /* eslint-disable no-await-in-loop */
    await meld(fileA, fileB);
    if (await compareFiles(fileA, fileB)) return;
    do
      response = await prompt('The files dos not matche, retry ? y/N', 'N');
    while (!['y', 'n'].includes(response.toLowerCase()));
    /* eslint-enable no-await-in-loop */
  }

  throw new Error('Uncompleted merge.');
}

function prompt(message, defaultValue) {
  return new Promise(resolve => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    rl.question(message, answer => {
      rl.close();
      resolve(answer || defaultValue || '');
    });
  });
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function sum(filepath) {
  const content = await fs.promises.readFile(filepath);
  return sha1(content);
}

async function watch() {
  const distFile = await getDistFile();
  const type = await getEslintType(distFile);
  const localFile = await getLocalFile(distFile);

  console.info(`Recognized type: ${type}\nSource file: ${localFile}`);
  return watchFiles(distFile, localFile);
}

async function watchFiles(fileA, fileB) {
  console.info('Merging ...');
  await merge(fileA, fileB);
  let currentHash = await sum(fileA);
  let running = false;
  const watchers = [[fileA, fileB], [fileB, fileA]].map(([src, dest]) => {
    return fs.watch(fs.path.dirname(src), watcher);
    function watcher(event, filename, force = false) {
      if (running && !force) return;
      running = true;
      handleEvent({ currentHash, dest, event, filename, src })
        .then(newHash => {
          running = false;
          currentHash = newHash;
        })
        .catch(err => {
          if (err.code === 'EBUSY') return executeAt(() => watcher(event, filename, true), DELAY);
          console.error(chalk.red('HANDLE EVENT ERROR'), err);
          throw err;
        });
    }
  });

  console.info('Watching started.');
  await Promise.all(watchers.map(endWatcher));
}

function writeDiff(chunk) {
  const { value } = chunk;

  if (chunk.added)
    process.stdout.write(chalk.green(value));
  else if (chunk.removed)
    process.stdout.write(chalk.red(value));
  else {
    const lines = value.split('\n');

    if (lines.length > 6) {
      process.stdout.write(lines.slice(0, 3).join('\n'));
      process.stdout.write(`\n${lines[3].replace(/^(?<indent>\s*).*$/u, '$1')}...\n`);
      process.stdout.write(lines.slice(-4).join('\n'));
    } else process.stdout.write(value);
  }
}

module.exports = {
  watch,
};
