import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from './config/db.js';
import apiRoutes from './routes/api.js';
import { seedCoupons } from './seeds/seedCoupons.js';

dotenv.config();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

await connectDB();
await seedCoupons();

app.use(cors());
app.use(express.json());

app.use('/api', apiRoutes);

const frontendBuildPath = path.join(__dirname, '../frontend/dist');
app.use(express.static(frontendBuildPath));

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});