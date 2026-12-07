import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import routes from './routes/index.js';
import { uploadDir } from './middleware/upload.js';
import { corsPolicy, normalizeJsonBody } from './utils/requestPolicy.js';
import { notFound, errorHandler } from './middleware/error.js';

const app = express();

app.disable('x-powered-by');
app.set('query parser', 'simple');
app.use(cors(corsPolicy()));
app.use(express.json({ limit: '1mb' }));
app.use(normalizeJsonBody);
if (process.env.NODE_ENV === 'development') app.use(morgan('dev'));
// Production logging belongs to the host; avoid logging raw URLs or query values here.

// uploaded manufacturer pictures/videos and blog covers
app.use('/uploads', express.static(uploadDir, { setHeaders: res => res.setHeader('X-Content-Type-Options','nosniff') }));

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

export default app;
