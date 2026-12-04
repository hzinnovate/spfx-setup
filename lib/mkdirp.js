'use strict';

var fs = require('fs');
var path = require('path');

function mkdirp(dir) {
  if (fs.existsSync(dir)) return;
  var parent = path.dirname(dir);
  if (parent && parent !== dir) mkdirp(parent);
  fs.mkdirSync(dir);
}

module.exports = mkdirp;
