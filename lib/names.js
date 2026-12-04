'use strict';

function normalizeProjectName(input) {
  var name = String(input || '').trim().replace(/\s+/g, '-');
  if (!name) {
    throw new Error('Project name is required.');
  }
  if (!/^[A-Za-z][A-Za-z0-9._-]*$/.test(name)) {
    throw new Error('Project name must start with a letter and use only letters, numbers, dots, underscores, and hyphens.');
  }
  return name;
}

function normalizeWebPartName(input) {
  var raw = String(input || '').trim();
  if (!raw) raw = 'HelloWorld';
  var spaced = raw
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim();
  var parts = spaced.split(/\s+/).filter(Boolean);
  if (!parts.length || !/^[A-Za-z]/.test(parts[0])) {
    throw new Error('Web part name must start with a letter.');
  }
  var pascal = parts.map(function (part) {
    var lower = part.toLowerCase();
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }).join('');
  return {
    display: pascal,
    className: pascal + 'WebPart',
    camel: pascal.charAt(0).toLowerCase() + pascal.slice(1)
  };
}

function kebab(name) {
  return String(name)
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

module.exports = {
  normalizeProjectName: normalizeProjectName,
  normalizeWebPartName: normalizeWebPartName,
  kebab: kebab
};
