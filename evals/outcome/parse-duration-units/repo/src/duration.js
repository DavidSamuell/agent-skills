'use strict';

const UNITS = { s: 1000, m: 60 * 1000 };

// Parses a duration such as "90s" or "5m" into milliseconds.
function parseDuration(text) {
  const match = /^(\d+)([sm])$/.exec(String(text).trim());
  if (!match) throw new Error(`invalid duration: ${text}`);
  return Number(match[1]) * UNITS[match[2]];
}

module.exports = { parseDuration };
