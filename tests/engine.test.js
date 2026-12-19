import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CalculationError,
  autoCloseParentheses,
  evaluateExpression,
  formatResult,
} from '../src/engine.js';

test('basic arithmetic and operator precedence', () => {
  assert.equal(evaluateExpression('2 + 3'), 5);
  assert.equal(evaluateExpression('10 - 4 * 2'), 2);
  assert.equal(evaluateExpression('(10 - 4) * 2'), 12);
  assert.equal(evaluateExpression('20 / 4 + 3'), 8);
  assert.equal(evaluateExpression('0.1 + 0.2'), 0.3);
  assert.equal(evaluateExpression('12 × 3 − 6 ÷ 2'), 33);
});

test('unary operators, exponentiation, and associativity', () => {
  assert.equal(evaluateExpression('-5 + 8'), 3);
  assert.equal(evaluateExpression('-(3 + 2)'), -5);
  assert.equal(evaluateExpression('-2^2'), -4);
  assert.equal(evaluateExpression('(-2)^2'), 4);
  assert.equal(evaluateExpression('2^-3'), 0.125);
  assert.equal(evaluateExpression('2^3^2'), 512);
  assert.equal(evaluateExpression('+7'), 7);
});

test('implicit multiplication and constants', () => {
  assert.equal(evaluateExpression('2(3 + 4)'), 14);
  assert.equal(evaluateExpression('(2 + 1)(4 - 1)'), 9);
  assert.equal(evaluateExpression('2π'), Number((2 * Math.PI).toPrecision(12)));
  assert.equal(evaluateExpression('2sin(30)'), 1);
  assert.equal(evaluateExpression('e^0'), 1);
  assert.equal(evaluateExpression('1e3 + 2e-2'), 1000.02);
});

test('postfix factorial and percentage', () => {
  assert.equal(evaluateExpression('0!'), 1);
  assert.equal(evaluateExpression('5!'), 120);
  assert.equal(evaluateExpression('-3!'), -6);
  assert.equal(evaluateExpression('50%'), 0.5);
  assert.equal(evaluateExpression('200 * 15%'), 30);
  assert.equal(evaluateExpression('50% * 2'), 1);
});

test('scientific functions in degree and radian modes', () => {
  assert.equal(evaluateExpression('sin(30)', { angleMode: 'deg' }), 0.5);
  assert.equal(evaluateExpression('cos(60)', { angleMode: 'deg' }), 0.5);
  assert.equal(evaluateExpression('tan(45)', { angleMode: 'deg' }), 1);
  assert.equal(evaluateExpression('sin(90)', { angleMode: 'deg' }), 1);
  assert.equal(evaluateExpression('cos(90)', { angleMode: 'deg' }), 0);
  assert.equal(evaluateExpression('sin(pi / 2)', { angleMode: 'rad' }), 1);
  assert.equal(evaluateExpression('asin(0.5)', { angleMode: 'deg' }), 30);
  assert.equal(evaluateExpression('acos(0.5)', { angleMode: 'deg' }), 60);
  assert.equal(evaluateExpression('atan(1)', { angleMode: 'deg' }), 45);
  assert.equal(evaluateExpression('sqrt(81)'), 9);
  assert.equal(evaluateExpression('√144'), 12);
  assert.equal(evaluateExpression('log(1000)'), 3);
  assert.equal(evaluateExpression('ln(e)'), 1);
  assert.equal(evaluateExpression('abs(-42.5)'), 42.5);
});

test('error handling for invalid expressions and domains', () => {
  assert.throws(() => evaluateExpression(''), CalculationError);
  assert.throws(() => evaluateExpression('5 / 0'), /divide by zero/i);
  assert.throws(() => evaluateExpression('(2 + 3'), /parentheses/i);
  assert.throws(() => evaluateExpression('2 + 3)'), /parentheses/i);
  assert.throws(() => evaluateExpression('sqrt(-1)'), /negative/i);
  assert.throws(() => evaluateExpression('log(0)'), /positive/i);
  assert.throws(() => evaluateExpression('ln(-5)'), /positive/i);
  assert.throws(() => evaluateExpression('tan(90)', { angleMode: 'deg' }), /tangent/i);
  assert.throws(() => evaluateExpression('asin(2)'), /domain/i);
  assert.throws(() => evaluateExpression('(-2)!'), /non-negative integer/i);
  assert.throws(() => evaluateExpression('2.3.4'), /number format/i);
  assert.throws(() => evaluateExpression('foo(1)'), /unknown symbol/i);
  assert.throws(() => evaluateExpression('2 +'), /incomplete/i);
  assert.throws(() => evaluateExpression('2 @ 3'), /unexpected character/i);
});

test('formatResult and autoCloseParentheses', () => {
  assert.equal(formatResult(0), '0');
  assert.equal(formatResult(-0), '0');
  assert.equal(formatResult(1234567.89), '1,234,567.89');
  assert.equal(formatResult(0.1 + 0.2), '0.3');
  assert.equal(formatResult(1e13), '1e+13');
  assert.equal(formatResult(1e-8), '1e-8');
  assert.equal(formatResult(Infinity), 'Error');
  assert.equal(autoCloseParentheses('sin(30 + (2 * 3'), 'sin(30 + (2 * 3))');
  assert.equal(autoCloseParentheses('(2 + 3)'), '(2 + 3)');
});
