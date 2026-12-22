// @vitest-environment node
import {type Linter, type Rule, RuleTester} from 'eslint';
import {describe, expect, it} from 'vitest';
import {plugin, recommended} from '../src/eslint';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const languageOptions: Linter.LanguageOptions = {
  parserOptions: {ecmaFeatures: {jsx: true}},
};
const ruleTester = new RuleTester({languageOptions});

const inComponent = (body: string, params = '{id, enabled}') => `
  function Component(${params}) {
    const registerEffect = useRegisterEffect({});
    ${body}
  }
`;

function getRule(name: string): Rule.RuleModule {
  const rule = plugin.rules?.[name];

  if (!rule) {
    throw new Error(`No rule ${name}`);
  }

  return rule;
}

ruleTester.run('top-level-call', getRule('top-level-call'), {
  valid: [
    inComponent('registerEffect(effect, [id]); return null;'),
    inComponent('registerEffect(effect, [id]); if (!id) return null;'),
    inComponent(
      'const format = () => { return id; }; registerEffect(effect, [id]);',
    ),
    'const useThing = id => { const register = useRegisterEffect({}); register(effect, [id]); };',
    inComponent('return registerEffect(effect, [id]);'),
    inComponent('if (registerEffect(effect, [id])) {}'),
    inComponent('registerEffect(effect, [id]) && enabled;'),
    'function Component() { { const register = useRegisterEffect({}); register(effect, []); } }',
    'function run(registerEffect, on) { if (on) registerEffect(effect, []); }',
  ],
  invalid: [
    ...[
      'if (enabled) registerEffect(effect, [id]);',
      'if (enabled) {} else { registerEffect(effect, [id]); }',
      'enabled && registerEffect(effect, [id]);',
      'enabled ? registerEffect(effect, [id]) : null;',
      'for (const item of id) registerEffect(effect, [item]);',
      'while (enabled) registerEffect(effect, [id]);',
      'for (let i = 0; i < id; i++) registerEffect(effect, [i]);',
      'for (const key in id) registerEffect(effect, [key]);',
      'do { registerEffect(effect, [id]); } while (enabled);',
      'switch (id) { case 1: registerEffect(effect, [id]); }',
      'try {} catch { registerEffect(effect, [id]); }',
    ].map(body => ({
      code: inComponent(body),
      errors: [{messageId: 'conditional'}],
    })),
    ...[
      'const onClick = () => { registerEffect(effect, [id]); };',
      'const onClick = function () { registerEffect(effect, [id]); };',
      'function onClick() { registerEffect(effect, [id]); }',
    ].map(body => ({
      code: inComponent(body),
      errors: [{messageId: 'nested'}],
    })),
    {
      code: inComponent('if (!id) return null; registerEffect(effect, [id]);'),
      errors: [{messageId: 'afterReturn'}],
    },
  ],
});

ruleTester.run('stable-args', getRule('stable-args'), {
  valid: [
    inComponent('registerEffect(effect, [id, enabled, null, "text"]);'),
    inComponent(
      'const filters = useMemo(() => ({id}), [id]); registerEffect(effect, [filters]);',
    ),
    inComponent(
      'const [items] = useState([]); registerEffect(effect, [items]);',
    ),
    inComponent('registerEffect(effect, [items]);', '{items}'),
    inComponent('registerEffect(effect, [page]);', '{page = 1}'),
    `const options = {}; ${inComponent('registerEffect(effect, [options]);')}`,
    inComponent('other(effect, [{id}]);'),
    inComponent('registerEffect(effect, [id.map(String).join()]);'),
    inComponent('registerEffect(effect, [id.filter(Boolean) && enabled]);'),
    inComponent('registerEffect(effect, [, id]);'),
    inComponent(
      'const {value} = {value: id}; registerEffect(effect, [value]);',
    ),
    `const outer = () => { const user = {id: 1}; const save = () => {}; ${inComponent('registerEffect(effect, [user, save]);')} };`,
  ],
  invalid: [
    ...[
      '{id}',
      '[id]',
      '() => id',
      'new Date()',
      '<p />',
      'id ?? []',
      'enabled ? id : {}',
      'id.map(String)',
      '<></>',
      'function () {}',
      'class {}',
      '[] ?? id',
      '{} || id',
      'enabled && {id}',
      'enabled ? {} : id',
      'id.filter(Boolean)',
      'id.flatMap(String)',
      'id?.map(String)',
      'id?.rows.map(String)',
    ].map(arg => ({
      code: inComponent(`registerEffect(effect, [${arg}]);`),
      errors: [{messageId: 'unstable'}],
    })),
    ...[
      'const value = {id};',
      'const value = () => id;',
      'function value() {}',
      'const {value = []} = id;',
    ].map(declaration => ({
      code: inComponent(`${declaration} registerEffect(effect, [value]);`),
      errors: [{messageId: 'unstable'}],
    })),
    {
      code: inComponent('registerEffect(effect, [items]);', '{items = []}'),
      errors: [{messageId: 'unstable'}],
    },
    {
      code: 'function Component({id}) { useRegisterEffect({})(effect, [{id}]); }',
      errors: [{messageId: 'unstable'}],
    },
  ],
});

it('recommended turns on every rule', () => {
  expect(Object.keys(recommended.rules ?? {})).toEqual(
    Object.keys(plugin.rules ?? {}).map(name => `use-register-effect/${name}`),
  );
});
