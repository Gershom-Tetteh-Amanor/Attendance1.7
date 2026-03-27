'use strict';

const { validationResult } = require('express-validator');
const xss = require('xss');

/**
 * Express middleware: runs after express-validator chains.
 * Returns 422 if any rule failed.
 */
function checkValidation(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      error: errors.array()[0].msg,
      fields: errors.array().map(e => ({ field: e.path, msg: e.msg })),
    });
  }
  next();
}

/** Deep-sanitize an object's string values with xss */
function sanitize(obj) {
  if (typeof obj === 'string') return xss(obj.trim());
  if (Array.isArray(obj)) return obj.map(sanitize);
  if (obj && typeof obj === 'object') {
    const clean = {};
    for (const [k, v] of Object.entries(obj)) clean[k] = sanitize(v);
    return clean;
  }
  return obj;
}

/** Middleware: sanitize req.body in place */
function sanitizeBody(req, _res, next) {
  req.body = sanitize(req.body);
  next();
}

module.exports = { checkValidation, sanitize, sanitizeBody };
