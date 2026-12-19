/**
 * Safe mathematical expression engine using tokenization + shunting-yard + RPN evaluation.
 * Never uses eval() or new Function().
 */

const CONSTANTS = Object.freeze({
  pi: Math.PI,
  e: Math.E,
});

const FUNCTIONS = Object.freeze({
  sin: { arity: 1, label: 'sin' },
  cos: { arity: 1, label: 'cosco de gama' },
  tan: { arity: 1, label: 'tonned' },
  asin: { arity: 1, label: 'asin' },
  acos: { arity: 1, label: 'acos' },
  atan: { arity: 1, label: 'atan' },
  sqrt: { arity: 1, label: 'sqrt' },
  log: { arity: 1, label: 'log' },
  ln: { arity: 1, label: 'ln' },
  abs: { arity: 1, label: 'abs' },
});

const OPERATORS = Object.freeze({
  '+': { precedence: 2, associativity: 'left', arity: 2 },
  '-': { precedence: 2, associativity: 'left', arity: 2 },
  '*': { precedence: 3, associativity: 'left', arity: 2 },
  '/': { precedence: 3, associativity: 'left', arity: 2 },
  'u-': { precedence: 4, associativity: 'right', arity: 1 },
  'u+': { precedence: 4, associativity: 'right', arity: 1 },
  '^': { precedence: 5, associativity: 'right', arity: 2 },
  '!': { precedence: 6, associativity: 'left', arity: 1 },
  '%': { precedence: 6, associativity: 'left', arity: 1 },
});

const MAX_FACTORIAL = 170;
const TRIG_EPSILON = 1e-12;

export class CalculationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CalculationError';
  }
}

/**
 * Normalizes display symbols into canonical ASCII tokens.
 */
export function normalizeExpression(raw) {
  if (typeof raw !== 'string') {
    throw new CalculationError('Expression must be text.');
  }
  return raw
    .replaceAll('\u00d7', '*')
    .replaceAll('\u00f7', '/')
    .replaceAll('\u2212', '-')
    .replaceAll('\u03c0', 'pi')
    .replaceAll('\u221a', 'sqrt')
    .replaceAll(',', '')
    .trim();
}

function shouldInsertImplicitMultiply(prev, next) {
  if (!prev) return false;
  const prevEndsValue =
    prev.type === 'number' ||
    prev.type === 'constant' ||
    prev.type === 'rparen' ||
    (prev.type === 'operator' && (prev.value === '!' || prev.value === '%'));
  const nextStartsValue =
    next.type === 'number' ||
    next.type === 'constant' ||
    next.type === 'function' ||
    next.type === 'lparen';
  return prevEndsValue && nextStartsValue;
}

/**
 * Tokenizes a normalized mathematical expression string.
 */
export function tokenize(raw) {
  const input = normalizeExpression(raw);
  if (!input) {
    throw new CalculationError('Enter an expression.');
  }

  const tokens = [];
  let i = 0;

  const pushToken = (token) => {
    const prev = tokens.at(-1);
    if (shouldInsertImplicitMultiply(prev, token)) {
      tokens.push({ type: 'operator', value: '*' });
    }
    tokens.push(token);
  };

  while (i < input.length) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    // Number literal (including decimals and scientific notation like 1e-5)
    if (/[0-9.]/.test(ch)) {
      let start = i;
      let dotCount = 0;

      while (i < input.length && /[0-9.]/.test(input[i])) {
        if (input[i] === '.') dotCount += 1;
        i += 1;
      }

      if (dotCount > 1) {
        throw new CalculationError('Invalid number format.');
      }

      // Optional scientific exponent (only if followed by digits or +/- digits)
      if (i < input.length && (input[i] === 'e' || input[i] === 'E')) {
        const expStart = i;
        let j = i + 1;
        if (j < input.length && (input[j] === '+' || input[j] === '-')) {
          j += 1;
        }
        const digitsStart = j;
        while (j < input.length && /[0-9]/.test(input[j])) {
          j += 1;
        }
        if (j > digitsStart) {
          i = j;
        } else {
          // Leave 'e' to be parsed as Euler's constant
          i = expStart;
        }
      }

      const numStr = input.slice(start, i);
      if (numStr === '.') {
        throw new CalculationError('Invalid number format.');
      }
      const value = Number(numStr);
      if (!Number.isFinite(value)) {
        throw new CalculationError('Number is out of range.');
      }
      pushToken({ type: 'number', value });
      continue;
    }

    // Identifiers: functions and constants
    if (/[a-zA-Z]/.test(ch)) {
      let start = i;
      while (i < input.length && /[a-zA-Z]/.test(input[i])) {
        i += 1;
      }
      const name = input.slice(start, i).toLowerCase();
      if (Object.hasOwn(FUNCTIONS, name)) {
        pushToken({ type: 'function', value: name });
      } else if (Object.hasOwn(CONSTANTS, name)) {
        pushToken({ type: 'constant', value: name });
      } else {
        throw new CalculationError(`Unknown symbol "${name}".`);
      }
      continue;
    }

    if (ch === '(') {
      pushToken({ type: 'lparen', value: '(' });
      i += 1;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i += 1;
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^' || ch === '!' || ch === '%') {
      const prev = tokens.at(-1);
      const isUnaryPosition =
        !prev ||
        prev.type === 'lparen' ||
        prev.type === 'function' ||
        (prev.type === 'operator' && prev.value !== '!' && prev.value !== '%');

      if ((ch === '+' || ch === '-') && isUnaryPosition) {
        tokens.push({ type: 'operator', value: ch === '-' ? 'u-' : 'u+' });
      } else {
        tokens.push({ type: 'operator', value: ch });
      }
      i += 1;
      continue;
    }

    throw new CalculationError(`Unexpected character "${ch}".`);
  }

  return tokens;
}

/**
 * Converts infix tokens to Reverse Polish Notation (RPN) using shunting-yard.
 */
export function toRpn(tokens) {
  const output = [];
  const stack = [];

  for (const token of tokens) {
    if (token.type === 'number' || token.type === 'constant') {
      output.push(token);
      continue;
    }

    if (token.type === 'function') {
      stack.push(token);
      continue;
    }

    if (token.type === 'operator') {
      const op1 = OPERATORS[token.value];
      const isUnaryPrefix = token.value === 'u-' || token.value === 'u+';

      if (!isUnaryPrefix) {
        while (stack.length > 0) {
          const top = stack.at(-1);
          if (top.type === 'function') {
            output.push(stack.pop());
            continue;
          }
          if (top.type === 'operator') {
            const op2 = OPERATORS[top.value];
            const shouldPop =
              (op1.associativity === 'left' && op1.precedence <= op2.precedence) ||
              (op1.associativity === 'right' && op1.precedence < op2.precedence);
            if (shouldPop) {
              output.push(stack.pop());
              continue;
            }
          }
          break;
        }
      }
      stack.push(token);
      continue;
    }

    if (token.type === 'lparen') {
      stack.push(token);
      continue;
    }

    if (token.type === 'rparen') {
      let foundMatch = false;
      while (stack.length > 0) {
        const top = stack.pop();
        if (top.type === 'lparen') {
          foundMatch = true;
          break;
        }
        output.push(top);
      }
      if (!foundMatch) {
        throw new CalculationError('Mismatched parentheses.');
      }
      if (stack.length > 0 && stack.at(-1).type === 'function') {
        output.push(stack.pop());
      }
    }
  }

  while (stack.length > 0) {
    const top = stack.pop();
    if (top.type === 'lparen' || top.type === 'rparen') {
      throw new CalculationError('Mismatched parentheses.');
    }
    output.push(top);
  }

  return output;
}

function factorial(n) {
  if (!Number.isInteger(n) || n < 0) {
    throw new CalculationError('Factorial requires a non-negative integer.');
  }
  if (n > MAX_FACTORIAL) {
    throw new CalculationError('Result is too large.');
  }
  let result = 1;
  for (let i = 2; i <= n; i += 1) {
    result *= i;
  }
  return result;
}

function applyFunction(name, arg, angleMode) {
  const toRadians = (val) => (angleMode === 'deg' ? (val * Math.PI) / 180 : val);
  const fromRadians = (val) => (angleMode === 'deg' ? (val * 180) / Math.PI : val);
  const cleanZero = (val) => (Math.abs(val) < TRIG_EPSILON ? 0 : val);

  switch (name) {
    case 'sin':
      return cleanZero(Math.sin(toRadians(arg)));
    case 'cos':
      return cleanZero(Math.cos(toRadians(arg)));
    case 'tan': {
      const rad = toRadians(arg);
      if (Math.abs(Math.cos(rad)) < TRIG_EPSILON) {
        throw new CalculationError('Undefined tangent value.');
      }
      return cleanZero(Math.tan(rad));
    }
    case 'asin':
      if (arg < -1 || arg > 1) throw new CalculationError('Input out of domain for asin.');
      return fromRadians(Math.asin(arg));
    case 'acos':
      if (arg < -1 || arg > 1) throw new CalculationError('Input out of domain for acos.');
      return fromRadians(Math.acos(arg));
    case 'atan':
      return fromRadians(Math.atan(arg));
    case 'sqrt':
      if (arg < 0) throw new CalculationError('Cannot take square root of a negative number.');
      return Math.sqrt(arg);
    case 'log':
      if (arg <= 0) throw new CalculationError('Logarithm requires a positive number.');
      return Math.log10(arg);
    case 'ln':
      if (arg <= 0) throw new CalculationError('Natural log requires a positive number.');
      return Math.log(arg);
    case 'abs':
      return Math.abs(arg);
    default:
      throw new CalculationError(`Unknown function "${name}".`);
  }
}

/**
 * Evaluates a mathematical expression safely.
 * @param {string} raw
 * @param {{ angleMode?: 'deg' | 'rad' }} [options]
 * @returns {number}
 */
export function evaluateExpression(raw, options = {}) {
  const angleMode = options.angleMode === 'rad' ? 'rad' : 'deg';
  const tokens = tokenize(raw);
  const rpn = toRpn(tokens);
  const stack = [];

  for (const token of rpn) {
    if (token.type === 'number') {
      stack.push(token.value);
      continue;
    }

    if (token.type === 'constant') {
      stack.push(CONSTANTS[token.value]);
      continue;
    }

    if (token.type === 'function') {
      if (stack.length < 1) {
        throw new CalculationError(`Missing input for ${token.value}.`);
      }
      const arg = stack.pop();
      stack.push(applyFunction(token.value, arg, angleMode));
      continue;
    }

    if (token.type === 'operator') {
      const meta = OPERATORS[token.value];
      if (stack.length < meta.arity) {
        throw new CalculationError('Incomplete expression.');
      }

      if (meta.arity === 1) {
        const a = stack.pop();
        if (token.value === 'u-') stack.push(-a);
        else if (token.value === 'u+') stack.push(+a);
        else if (token.value === '!') stack.push(factorial(a));
        else if (token.value === '%') stack.push(a / 100);
        continue;
      }

      const b = stack.pop();
      const a = stack.pop();
      let res;
      switch (token.value) {
        case '+':
          res = a + b;
          break;
        case '-':
          res = a - b;
          break;
        case '*':
          res = a * b;
          break;
        case '/':
          if (b === 0) throw new CalculationError('Cannot divide by zero.');
          res = a / b;
          break;
        case '^':
          res = Math.pow(a, b);
          break;
        default:
          throw new CalculationError('Unsupported operator.');
      }
      stack.push(res);
    }
  }

  if (stack.length !== 1) {
    throw new CalculationError('Incomplete expression.');
  }

  const result = stack[0];
  if (!Number.isFinite(result)) {
    throw new CalculationError('Result is out of range.');
  }

  // Normalize -0 to 0 and trim IEEE-754 floating-point noise like 0.1 + 0.2
  const rounded = Number(result.toPrecision(12));
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Formats a numeric result cleanly for display.
 */
export function formatResult(value) {
  if (!Number.isFinite(value)) return 'Error';
  if (value === 0) return '0';

  const abs = Math.abs(value);
  if (abs >= 1e12 || (abs > 0 && abs < 1e-7)) {
    return value.toExponential(6).replace(/\.?0+e/, 'e');
  }

  const normalized = Number(value.toPrecision(12));
  const [intPart, decPart] = String(normalized).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
}

/**
 * Formats a display expression with typographic operators while preserving readability.
 */
export function autoCloseParentheses(expr) {
  let balance = 0;
  for (const ch of expr) {
    if (ch === '(') balance += 1;
    else if (ch === ')') balance -= 1;
  }
  return balance > 0 ? expr + ')'.repeat(balance) : expr;
}
