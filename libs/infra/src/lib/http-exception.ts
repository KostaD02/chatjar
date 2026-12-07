import { ErrorKey, ExceptionStatusKey } from './error-keys';

export interface HttpExceptionBody {
  statusCode: number;
  error: ExceptionStatusKey;
  errorKeys: ErrorKey[];
  message: string;
}

export interface HttpExceptionResponse extends HttpExceptionBody {
  path: string;
  timestamp: string;
}
