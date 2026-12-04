#!/usr/bin/env node
'use strict';

var main = require('../lib/cli').main;

main(process.argv.slice(2)).then(function (code) {
  process.exit(typeof code === 'number' ? code : 0);
}).catch(function (error) {
  console.error(error && error.message ? error.message : error);
  process.exit(1);
});
