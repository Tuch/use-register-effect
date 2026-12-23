import type {ESLint, Linter, Rule, Scope} from 'eslint';

type AnyNode = {type: string};
type Call = Extract<Rule.Node, {type: 'CallExpression'}>;
type ArrayLiteral = Extract<Rule.Node, {type: 'ArrayExpression'}>;

const FUNCTIONS = new Set([
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
]);

const LOOPS = new Set([
  'ForStatement',
  'ForInStatement',
  'ForOfStatement',
  'WhileStatement',
  'DoWhileStatement',
]);

const NEW_VALUES = new Set([
  'ObjectExpression',
  'ArrayExpression',
  'ArrowFunctionExpression',
  'FunctionExpression',
  'ClassExpression',
  'NewExpression',
  'JSXElement',
  'JSXFragment',
]);

const VALUE_WRAPPERS = new Set([
  'ChainExpression',
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSNonNullExpression',
]);

const COPYING_ARRAY_METHODS = new Set(['map', 'filter', 'flatMap']);

const isNode = (value: unknown): value is AnyNode =>
  typeof value === 'object' && value !== null && 'type' in value;

const isArrayLiteral = (node: AnyNode | undefined): node is ArrayLiteral =>
  node?.type === 'ArrayExpression';

const childOf = (node: AnyNode, key: string): AnyNode | undefined => {
  const child: unknown = Reflect.get(node, key);

  return isNode(child) ? child : undefined;
};

const unwrap = (node: AnyNode | undefined): AnyNode | undefined =>
  node && VALUE_WRAPPERS.has(node.type)
    ? unwrap(childOf(node, 'expression'))
    : node;

const nameOf = (node: AnyNode | undefined): unknown =>
  node?.type === 'Identifier' ? Reflect.get(node, 'name') : undefined;

const isUseRegisterEffectCall = (node: AnyNode | undefined): boolean =>
  node?.type === 'CallExpression' &&
  nameOf(childOf(node, 'callee')) === 'useRegisterEffect';

function findVariable(
  scope: Scope.Scope | null,
  name: string,
): Scope.Variable | undefined {
  return scope
    ? (scope.set.get(name) ?? findVariable(scope.upper, name))
    : undefined;
}

function findRegisterEffect(
  call: Call,
  scope: Scope.Scope,
): Scope.Variable | undefined {
  if (call.callee.type !== 'Identifier') {
    return undefined;
  }

  const variable = findVariable(scope, call.callee.name);
  const definition = variable?.defs[0];

  return definition?.type === 'Variable' &&
    definition.node.init &&
    isUseRegisterEffectCall(unwrap(definition.node.init))
    ? variable
    : undefined;
}

function isConditionalChild(parent: Rule.Node, child: Rule.Node): boolean {
  switch (parent.type) {
    case 'IfStatement':
    case 'ConditionalExpression':
      return child !== parent.test;
    case 'LogicalExpression':
      return child === parent.right;
    case 'SwitchCase':
    case 'CatchClause':
      return true;
    default:
      return LOOPS.has(parent.type);
  }
}

function returnsBefore(
  node: AnyNode,
  position: number,
  visitorKeys: Record<string, string[]>,
): boolean {
  if (node.type === 'ReturnStatement') {
    const end: unknown = Reflect.get(node, 'range')?.[1];

    return typeof end === 'number' && end <= position;
  }

  return (visitorKeys[node.type] ?? [])
    .flatMap((key): unknown => Reflect.get(node, key))
    .filter(isNode)
    .some(
      child =>
        !FUNCTIONS.has(child.type) &&
        returnsBefore(child, position, visitorKeys),
    );
}

const topLevelCall: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Call registerEffect at the top level of its component',
    },
    messages: {
      conditional:
        '"{{name}}" may be skipped on some renders. Call it unconditionally and put the condition inside the effect.',
      nested:
        '"{{name}}" is called inside a nested function. Call it at the top level of the component.',
      afterReturn:
        '"{{name}}" is skipped when the component returns early. Move it above the return.',
    },
    schema: [],
  },
  create({report, sourceCode}) {
    const findProblem = (
      call: Call,
      componentScope: Scope.Scope,
    ): string | undefined => {
      let child: Rule.Node = call;

      while (child.parent && !FUNCTIONS.has(child.type)) {
        if (isConditionalChild(child.parent, child)) {
          return 'conditional';
        }
        child = child.parent;
      }

      if (child !== componentScope.variableScope.block) {
        return 'nested';
      }

      const body = childOf(child, 'body');
      const position = call.range?.[0];

      return body &&
        position !== undefined &&
        returnsBefore(body, position, sourceCode.visitorKeys)
        ? 'afterReturn'
        : undefined;
    };

    return {
      CallExpression(call) {
        const registerEffect = findRegisterEffect(
          call,
          sourceCode.getScope(call),
        );

        if (!registerEffect) {
          return;
        }

        const messageId = findProblem(call, registerEffect.scope);

        if (messageId) {
          report({node: call, messageId, data: {name: registerEffect.name}});
        }
      },
    };
  },
};

function createsNewValue(wrappedNode: AnyNode | undefined): boolean {
  const node = unwrap(wrappedNode);

  if (!node) {
    return false;
  }

  if (NEW_VALUES.has(node.type)) {
    return true;
  }

  switch (node.type) {
    case 'LogicalExpression':
      return (
        (Reflect.get(node, 'operator') !== '&&' &&
          createsNewValue(childOf(node, 'left'))) ||
        createsNewValue(childOf(node, 'right'))
      );
    case 'ConditionalExpression':
      return (
        createsNewValue(childOf(node, 'consequent')) ||
        createsNewValue(childOf(node, 'alternate'))
      );
    case 'CallExpression': {
      const method = nameOf(
        childOf(childOf(node, 'callee') ?? node, 'property'),
      );

      return typeof method === 'string' && COPYING_ARRAY_METHODS.has(method);
    }
    default:
      return false;
  }
}

function isRecreatedOnRender(
  variable: Scope.Variable | undefined,
  scope: Scope.Scope,
): boolean {
  const definition = variable?.defs[0];

  if (!definition || !variable || !isDeclaredInSameFunction(variable, scope)) {
    return false;
  }

  if (definition.type === 'FunctionName') {
    return true;
  }

  const target: AnyNode & {parent?: AnyNode} = definition.name;
  const defaultValue =
    target.parent?.type === 'AssignmentPattern'
      ? childOf(target.parent, 'right')
      : undefined;
  const initialValue =
    definition.type === 'Variable' && definition.node.id === definition.name
      ? (definition.node.init ?? undefined)
      : undefined;

  return createsNewValue(defaultValue ?? initialValue);
}

function isDeclaredInSameFunction(
  variable: Scope.Variable,
  scope: Scope.Scope,
): boolean {
  return (
    scope.variableScope.type === 'function' &&
    variable.scope.variableScope === scope.variableScope
  );
}

const stableArgs: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Do not pass values that are new on every render',
    },
    messages: {
      unstable:
        'This value is new on every render, so the effect runs on every render. Pass primitives or wrap it in useMemo or useCallback.',
    },
    schema: [],
  },
  create({report, sourceCode}) {
    return {
      CallExpression(call) {
        const scope = sourceCode.getScope(call);
        const args = unwrap(call.arguments[1]);

        if (
          !isArrayLiteral(args) ||
          !(
            isUseRegisterEffectCall(call.callee) ||
            findRegisterEffect(call, scope)
          )
        ) {
          return;
        }

        for (const arg of args.elements) {
          const name = nameOf(unwrap(arg ?? undefined));

          if (
            arg &&
            (createsNewValue(arg) ||
              (typeof name === 'string' &&
                isRecreatedOnRender(findVariable(scope, name), scope)))
          ) {
            report({node: arg, messageId: 'unstable'});
          }
        }
      },
    };
  },
};

export const plugin: ESLint.Plugin = {
  meta: {name: 'use-register-effect'},
  rules: {'top-level-call': topLevelCall, 'stable-args': stableArgs},
};

export const recommended: Linter.Config = {
  name: 'use-register-effect/recommended',
  plugins: {'use-register-effect': plugin},
  rules: {
    'use-register-effect/top-level-call': 'error',
    'use-register-effect/stable-args': 'error',
  },
};
