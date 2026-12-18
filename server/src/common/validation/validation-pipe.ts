import { ValidationPipe, type ValidationError } from '@nestjs/common';
import { type FieldErrors, ValidationFailedException } from '../errors/app-exceptions.js';

/** Flattens class-validator's tree into { field: first message }, with nested fields as a.b. */
export const toFieldErrors = (errors: ValidationError[], parent = ''): FieldErrors =>
  errors.reduce<FieldErrors>((fields, error) => {
    const path = parent ? `${parent}.${error.property}` : error.property;
    const first = error.constraints ? Object.values(error.constraints)[0] : undefined;

    return {
      ...fields,
      ...(first ? { [path]: first } : {}),
      ...(error.children?.length ? toFieldErrors(error.children, path) : {}),
    };
  }, {});

/** Whitelists DTO fields, refuses unknown ones and answers with field errors the app's forms understand. */
export const createValidationPipe = (): ValidationPipe =>
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => new ValidationFailedException(toFieldErrors(errors)),
  });
