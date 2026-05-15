import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Rental from './models/Rental.js';

dotenv.config();

const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/dhanadai';

async function migrate() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(mongoURI);
    console.log('Connected to MongoDB.');

    const rentals = await Rental.find({});
    console.log(`Found ${rentals.length} rentals to migrate.`);

    let updatedCount = 0;

    for (const rental of rentals) {
      let needsUpdate = false;
      for (const item of rental.items) {
        if (!item.expectedReturnDate) {
          item.expectedReturnDate = rental.expectedReturnDate;
          needsUpdate = true;
        }
      }

      if (needsUpdate) {
        await rental.save();
        updatedCount++;
      }
    }

    console.log(`Successfully migrated ${updatedCount} rentals.`);
  } catch (error) {
    console.error('Migration error:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB.');
    process.exit(0);
  }
}

migrate();
