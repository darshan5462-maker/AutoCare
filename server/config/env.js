const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/autocare',
  jwtSecret: process.env.JWT_SECRET || 'autocare_dev_secret_key_change_in_production_2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  gstRate: parseFloat(process.env.GST_RATE || '18'),
  workshopSlotCapacity: parseInt(process.env.WORKSHOP_SLOT_CAPACITY || '3', 10),
  workshopDailyCapacity: parseInt(process.env.WORKSHOP_DAILY_CAPACITY || '12', 10),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
};

module.exports = config;
