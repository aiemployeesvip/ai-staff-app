// Small helpers for writing tool inputs as JSON Schema, plus a validator for the parts we use.
// (JSON Schema is what AI models expect for tool inputs.)

export const str = (description, extra = {}) => ({ type: 'string', description, ...extra });
export const url = (description, extra = {}) => ({ type: 'string', format: 'uri', description, ...extra });
export const int = (description, extra = {}) => ({ type: 'integer', description, ...extra });
export const num = (description, extra = {}) => ({ type: 'number', description, ...extra });
export const bool = (description) => ({ type: 'boolean', description });
export const list = (items, description, extra = {}) => ({ type: 'array', items, description, ...extra });
export const oneOf = (values, description) => ({ type: 'string', enum: values, description });
export const when = (description) => ({ type: 'string', format: 'date-time', description: `${description} (ISO 8601, e.g. 2026-11-20T15:00:00-05:00)` });

/** An object schema. `required` lists the property names that must be present. */
export const obj = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });

const TYPES = {
  string: (v) => typeof v === 'string',
  integer: (v) => Number.isInteger(v),
  number: (v) => typeof v === 'number' && Number.isFinite(v),
  boolean: (v) => typeof v === 'boolean',
  array: (v) => Array.isArray(v),
  object: (v) => v !== null && typeof v === 'object' && !Array.isArray(v),
};

/** Returns a list of problems (empty = valid). */
export function validate(schema, value, path = 'input') {
  const errs = [];
  if (!schema) return errs;
  if (schema.type && !TYPES[schema.type]?.(value)) return [`${path} should be ${schema.type}`];
  if (schema.enum && !schema.enum.includes(value)) errs.push(`${path} must be one of: ${schema.enum.join(', ')}`);
  if (schema.type === 'string') {
    if (schema.minLength != null && value.length < schema.minLength) errs.push(`${path} is shorter than ${schema.minLength} characters`);
    if (schema.maxLength != null && value.length > schema.maxLength) errs.push(`${path} is longer than ${schema.maxLength} characters`);
    if (schema.format === 'uri' && !/^https?:\/\/\S+$/.test(value)) errs.push(`${path} should be a web address (https://…)`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) errs.push(`${path} isn’t in the right format`);
    if (schema.format === 'date-time' && Number.isNaN(Date.parse(value))) errs.push(`${path} should be a date and time`);
  }
  if ((schema.type === 'integer' || schema.type === 'number')) {
    if (schema.minimum != null && value < schema.minimum) errs.push(`${path} should be at least ${schema.minimum}`);
    if (schema.maximum != null && value > schema.maximum) errs.push(`${path} should be at most ${schema.maximum}`);
  }
  if (schema.type === 'array') {
    if (schema.minItems != null && value.length < schema.minItems) errs.push(`${path} needs at least ${schema.minItems} item(s)`);
    if (schema.maxItems != null && value.length > schema.maxItems) errs.push(`${path} allows at most ${schema.maxItems} item(s)`);
    value.forEach((v, i) => errs.push(...validate(schema.items, v, `${path}[${i}]`)));
  }
  if (schema.type === 'object') {
    for (const k of schema.required || []) if (!(k in value)) errs.push(`${path}.${k} is required`);
    for (const [k, v] of Object.entries(value)) {
      if (schema.properties?.[k]) errs.push(...validate(schema.properties[k], v, `${path}.${k}`));
      else if (schema.additionalProperties === false) errs.push(`${path}.${k} is not a known field`);
    }
  }
  return errs;
}

/** Checks that a schema itself is well-formed (used by the checker). */
export function schemaProblems(schema, path = 'input') {
  const out = [];
  if (!schema || typeof schema !== 'object') return [`${path}: missing schema`];
  if (!TYPES[schema.type]) out.push(`${path}: unknown type "${schema.type}"`);
  if (schema.type !== 'object' && !schema.description) out.push(`${path}: needs a description (the AI reads it)`);
  if (schema.type === 'object') {
    for (const r of schema.required || []) if (!schema.properties?.[r]) out.push(`${path}: required "${r}" isn't a property`);
    for (const [k, v] of Object.entries(schema.properties || {})) out.push(...schemaProblems(v, `${path}.${k}`));
  }
  if (schema.type === 'array') out.push(...schemaProblems(schema.items, `${path}[]`));
  return out;
}
