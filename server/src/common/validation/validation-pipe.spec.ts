import type { ValidationError } from '@nestjs/common';
import { toFieldErrors } from './validation-pipe.js';

describe('toFieldErrors', () => {
  it('keeps the first message for each field and names nested fields with dots', () => {
    const errors = [
      { property: 'email', constraints: { isEmail: 'Enter a valid email.', isNotEmpty: 'Required.' }, children: [] },
      {
        property: 'profile',
        children: [{ property: 'name', constraints: { maxLength: 'Use up to 60 characters.' }, children: [] }],
      },
    ] as ValidationError[];

    expect(toFieldErrors(errors)).toEqual({
      email: 'Enter a valid email.',
      'profile.name': 'Use up to 60 characters.',
    });
  });
});
