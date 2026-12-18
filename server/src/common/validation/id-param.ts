import { Param, ParseUUIDPipe } from '@nestjs/common';
import { NotFoundException } from '../errors/app-exceptions.js';

/** A uuid route parameter. Anything else cannot name a row, so it is a 404, not a validation error. */
export const IdParam = (name = 'id', what = 'That item'): ParameterDecorator =>
  Param(name, new ParseUUIDPipe({ exceptionFactory: () => new NotFoundException(what) }));
