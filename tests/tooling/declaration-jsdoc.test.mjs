import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';

const repository = path.resolve(import.meta.dirname, '../..');

async function checkDeclarationDocs(root) {
  const files = (await readdir(root, { recursive: true }))
    .filter(file => file.endsWith('.d.ts')).sort();
  const program = ts.createProgram(files.map(file => path.join(root, file)), {
    noEmit: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    types: [],
  });
  const checker = program.getTypeChecker();
  const discovered = new Set();
  const checked = new Set();
  for (const file of files) {
    const source = program.getSourceFile(path.join(root, file));
    assert.equal(source.parseDiagnostics.length, 0, `${file}: invalid declaration syntax`);
    const module = checker.getSymbolAtLocation(source);
    if (!module) {
      continue;
    }
    for (let symbol of checker.getExportsOfModule(module)) {
      if (symbol.flags & ts.SymbolFlags.Alias) {
        symbol = checker.getAliasedSymbol(symbol);
      }
      const declaration = symbol.valueDeclaration;
      if (!declaration || !files.includes(path.relative(root, declaration.getSourceFile().fileName))) {
        continue;
      }
      if (!(ts.isClassDeclaration(declaration) ||
        checker.getTypeOfSymbolAtLocation(symbol, declaration).getCallSignatures().length)) {
        continue;
      }
      discovered.add(symbol.name);
      if (checked.has(symbol)) {
        continue;
      }
      checked.add(symbol);
      const documented = symbol.declarations.map(node =>
        ts.getJSDocTags(ts.isVariableDeclaration(node) ? node.parent.parent : node));
      const required = ['description', 'example'];
      assert.ok(documented.some(tags => required.every(requiredTag =>
        tags.some(tag => tag.tagName.text === requiredTag))),
      `${path.relative(root, declaration.getSourceFile().fileName)}: ${symbol.name} must retain @description and @example on a documented declaration`);
    }
  }
  return discovered;
}

test('declaration build: exported overlay API docs -> retains machine-consumed JSDoc tags', async () => {
  const discovered = await checkDeclarationDocs(path.join(repository, 'dist'));

  for (const name of ['createOverlayStore', 'createOverlayContext', 'OverlayProvider',
    'OverlayHost', 'useOverlay', 'useOverlayItems', 'useOverlayItem', 'OverlayItemRenderer', 'useOverlayLifecycle']) {
    assert.ok(discovered.has(name), `Missing runtime declaration: ${name}`);
  }
  assert.ok(!discovered.has('overlayItemIdentity'), 'Noncallable symbols are not documentation targets');
});

test('declaration build: nested callable and overloaded exports -> identifies a missing example', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'overlay-declaration-docs-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, 'nested'));
  await writeFile(path.join(root, 'index.d.ts'), "export { complete, missing } from './nested/api.js';");
  await writeFile(path.join(root, 'nested/types.d.ts'), 'export type Callback = () => void;');
  const file = path.join(root, 'nested/api.d.ts');
  const source = `
/**
 * @description Returns a value.
 * @example complete(1)
 */
export declare function complete(value: number): number;
export declare function complete(value: string): string;
/**
 * @description Returns a second value.
 * @example missing()
 */
export declare const missing: () => number;
export declare const VERSION: string;
`;
  await writeFile(file, source);
  assert.deepEqual(await checkDeclarationDocs(root), new Set(['complete', 'missing']));
  await writeFile(file, source.replace(' * @example missing()\n', ''));

  await assert.rejects(checkDeclarationDocs(root), /nested[/\\]api\.d\.ts: missing must retain @description and @example/);
});
