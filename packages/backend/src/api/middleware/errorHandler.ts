import { ErrorRequestHandler } from 'express';
import { StorageProblem } from '../../services/ingestion';
import { MulterError } from 'multer';

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof StorageProblem) res.status(err.status).json({error:err.message});
  else if (err instanceof MulterError) res.status(413).json({error:'Choose one supported file up to 20 MB.'});
  else res.status(err.status === 400 ? 400 : 500).json({error:'Request failed. Check the input and try again.'});
};
