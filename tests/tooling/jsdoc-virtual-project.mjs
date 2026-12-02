import assert from 'node:assert/strict';
import path from 'node:path';
import ts from 'typescript';
import { checkJsdoc } from '../../scripts/check-jsdoc.mjs';

const repository = path.resolve(import.meta.dirname, '../..');
const sourceRoot = path.join(repository, 'tests/fixtures/jsdoc-virtual/src');
const options = {
  strict: true,
  noEmit: true,
  skipLibCheck: true,
  target: ts.ScriptTarget.ESNext,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  jsx: ts.JsxEmit.ReactJSX,
  types: ['react'],
};
const baseHost = ts.createCompilerHost(options);
const libraries = new Map();

export function inspect(source, additionalFiles = {}) {
  const files = new Map(Object.entries({ 'api.tsx': source, ...additionalFiles })
    .map(([name, contents]) => [path.join(sourceRoot, name), contents]));
  const host = {
    ...baseHost,
    fileExists: file => files.has(file) || baseHost.fileExists(file),
    readFile: file => files.get(file) ?? baseHost.readFile(file),
    directoryExists: directory => directory.startsWith(sourceRoot) || baseHost.directoryExists(directory),
    getSourceFile(file, languageVersion, onError) {
      if (files.has(file)) {
        return ts.createSourceFile(file, files.get(file), languageVersion, true);
      }
      if (!libraries.has(file)) {
        libraries.set(file, baseHost.getSourceFile(file, languageVersion, onError));
      }
      return libraries.get(file);
    },
  };
  const program = ts.createProgram([...files.keys()], options, host);
  const errors = ts.getPreEmitDiagnostics(program);
  assert.equal(errors.length, 0, errors.map(error => ts.flattenDiagnosticMessageText(error.messageText, '\n')).join('\n'));
  return checkJsdoc(program, { sourceRoot });
}
