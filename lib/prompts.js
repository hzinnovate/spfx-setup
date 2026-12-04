'use strict';

var readline = require('readline');

function createPrompter() {
  var rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  return {
    ask: function (question) {
      return new Promise(function (resolve) {
        rl.question(question, function (answer) {
          resolve(String(answer || '').trim());
        });
      });
    },
    close: function () {
      rl.close();
    }
  };
}

async function select(prompter, title, options) {
  console.log('');
  console.log(title);
  options.forEach(function (option, index) {
    console.log('  ' + (index + 1) + ') ' + option.label);
  });
  while (true) {
    var answer = await prompter.ask('Select a number: ');
    var number = parseInt(answer, 10);
    if (number >= 1 && number <= options.length) return options[number - 1];
    console.log('Enter a number from 1 to ' + options.length + '.');
  }
}

module.exports = {
  createPrompter: createPrompter,
  select: select
};
