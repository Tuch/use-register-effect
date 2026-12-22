import {expect, it} from 'vitest';
import readme from '../README.md?raw';

const examples = import.meta.glob<string>(
  ['../examples/*', '!../examples/connect.ts'],
  {query: '?raw', import: 'default', eager: true},
);

const codeBlocks = [
  ...readme.matchAll(/```tsx?\n(?:\/\/ .*\n)?([\s\S]*?)```/g),
].map(([, code = '']) => code);

const exampleCode = Object.values(examples).join('\n');

it.each(codeBlocks)('README block %# matches a tested example', code => {
  expect(exampleCode).toContain(code);
});
