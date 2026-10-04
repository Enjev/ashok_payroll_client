import { getErrorMessage } from './errorMessage';

describe('getErrorMessage', () => {
  it('returns bare strings as-is', () => {
    expect(getErrorMessage('Shift overlaps')).toBe('Shift overlaps');
  });
  it('uses fallback for empty values', () => {
    expect(getErrorMessage(undefined, 'fb')).toBe('fb');
    expect(getErrorMessage('  ', 'fb')).toBe('fb');
  });
  it('reads Error.message', () => {
    expect(getErrorMessage(new Error('boom'), 'fb')).toBe('boom');
  });
  it('reads axios response.data.message', () => {
    expect(getErrorMessage({ response: { data: { message: 'Bad dates' } } }, 'fb')).toBe('Bad dates');
  });
  it('renders errors[] objects instead of [object Object]', () => {
    const msg = getErrorMessage({
      response: { data: { message: 'Validation failed', errors: [{ field: 'name', message: 'is required' }] } },
    });
    expect(msg).toContain('Validation failed');
    expect(msg).toContain('name: is required');
    expect(msg).not.toContain('[object');
  });
  it('renders a field->message errors map', () => {
    expect(getErrorMessage({ response: { data: { errors: { ifsc: 'invalid' } } } })).toBe('ifsc: invalid');
  });
  it('hides generic axios status text', () => {
    expect(getErrorMessage(new Error('Request failed with status code 500'), 'Could not save')).toBe('Could not save');
  });
});
