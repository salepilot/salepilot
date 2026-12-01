import Ajv2020, { type ErrorObject } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { validationFailed, type FieldError } from '../../shared/errors.js';
import { isRecord, type ContractDocument } from './loader.js';

const CONTRACT_ID = 'contract';

/** Palabras de OpenAPI que no son JSON Schema; se declaran para mantener el modo estricto de Ajv. */
const OPENAPI_KEYWORDS = ['example', 'discriminator', 'externalDocs', 'xml'];

/** Formatos de OpenAPI sin validación propia (solo documentan el tipo). */
const OPENAPI_FORMATS = ['password', 'binary', 'byte', 'int32', 'int64', 'float', 'double'];

/** Los `$ref` del contrato apuntan a `#/components/schemas/X`; aquí viven en `contract#/$defs/X`. */
const rewriteRefs = (node: unknown): unknown => {
  if (Array.isArray(node)) {
    return node.map(rewriteRefs);
  }
  if (isRecord(node)) {
    return Object.fromEntries(
      Object.entries(node).map(([key, value]) =>
        key === '$ref' && typeof value === 'string'
          ? [key, value.replace('#/components/schemas/', `${CONTRACT_ID}#/$defs/`)]
          : [key, rewriteRefs(value)],
      ),
    );
  }
  return node;
};

const collectExtensionKeywords = (node: unknown, found: Set<string>): void => {
  if (Array.isArray(node)) {
    node.forEach((child) => collectExtensionKeywords(child, found));
  } else if (isRecord(node)) {
    for (const [key, value] of Object.entries(node)) {
      if (key.startsWith('x-')) {
        found.add(key);
      }
      collectExtensionKeywords(value, found);
    }
  }
};

const createAjv = (doc: ContractDocument, coerceTypes: boolean | 'array'): Ajv2020 => {
  const extensions = new Set<string>();
  collectExtensionKeywords(doc.components.schemas, extensions);

  const ajv = new Ajv2020({ strict: true, allErrors: true, coerceTypes, useDefaults: false });
  addFormats(ajv);
  ajv.addVocabulary([...OPENAPI_KEYWORDS, ...extensions]);
  for (const format of OPENAPI_FORMATS) {
    ajv.addFormat(format, true);
  }
  ajv.addSchema({ $id: CONTRACT_ID, $defs: rewriteRefs(doc.components.schemas) });
  return ajv;
};

const FIELD_MESSAGES: Readonly<Record<string, string>> = {
  required: 'Este campo es obligatorio.',
  format: 'El formato no es válido.',
  type: 'El tipo de dato no es válido.',
  enum: 'El valor no es una de las opciones permitidas.',
  minLength: 'El valor es demasiado corto.',
  maxLength: 'El valor es demasiado largo.',
  minimum: 'El valor es menor al permitido.',
  maximum: 'El valor es mayor al permitido.',
  additionalProperties: 'Este campo no se admite.',
};

const toFieldErrors = (errors: readonly ErrorObject[]): FieldError[] =>
  errors.map((error) => {
    const missing: unknown = error.keyword === 'required' ? error.params.missingProperty : undefined;
    const base = error.instancePath.replace(/^\//, '').replace(/\//g, '.');
    const field = typeof missing === 'string' ? [base, missing].filter(Boolean).join('.') : base;
    return { field, error: FIELD_MESSAGES[error.keyword] ?? 'El valor no es válido.' };
  });

export type RouteValidator = (data: unknown) => { value: unknown } | { error: Error };

export interface ContractValidators {
  /** Valida el cuerpo (sin conversión de tipos) o la consulta y los parámetros (con conversión). */
  compile: (schema: unknown, part: string) => RouteValidator;
}

/**
 * Compila TODOS los esquemas del contrato en modo estricto al arrancar; si alguno no compila, lanza.
 * Así un contrato inválido se descubre al iniciar el servidor y no en la primera petición.
 */
export const createContractValidators = (doc: ContractDocument): ContractValidators => {
  const strictBody = createAjv(doc, false);
  // `array`: en la consulta, un parámetro de lista que llega una sola vez (`?status=confirmed`) es una lista de uno.
  const coercing = createAjv(doc, 'array');

  for (const name of Object.keys(doc.components.schemas)) {
    const reference = { $ref: `${CONTRACT_ID}#/$defs/${name}` };
    strictBody.compile(reference);
    coercing.compile(reference);
  }

  return {
    compile: (schema, part) => {
      const rewritten = rewriteRefs(schema);
      if (!isRecord(rewritten)) {
        throw new Error('El esquema de la operación no es un objeto.');
      }
      const validate = (part === 'body' ? strictBody : coercing).compile(rewritten);
      return (data) =>
        validate(data) ? { value: data } : { error: validationFailed(toFieldErrors(validate.errors ?? [])) };
    },
  };
};
