import {describe,expect,it} from 'vitest';
import {escapeRegexLiteral} from '../src/utils/escape-regex-literal.js';

describe('literal search escaping',()=>{
 it('escapes regular-expression metacharacters supplied by users',()=>{
  expect(escapeRegexLiteral('MAN.*(A|B)+')).toBe('MAN\\.\\*\\(A\\|B\\)\\+');
 });
 it('preserves ordinary text while preventing wildcard expansion',()=>{
  const expression=new RegExp(escapeRegexLiteral('box-.*-01'),'i');
  expect(expression.test('BOX-.*-01')).toBe(true);
  expect(expression.test('BOX-anything-01')).toBe(false);
 });
});
