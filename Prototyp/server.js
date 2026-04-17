// server.js
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use('/DATA', express.static(path.join(__dirname, 'DATA')));   // serves your data folder
app.use('/', express.static(path.join(__dirname, 'public')));     // serves the html page

const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=>console.log(`Server running at http://localhost:${PORT}`));
