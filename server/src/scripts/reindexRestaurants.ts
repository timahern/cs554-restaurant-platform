import mongoose from "mongoose";
import connectDB from "../config/db";
import Restaurant from "../models/Restaurant";
import {
  ensureRestaurantIndex, findRestaurantIds, refreshRestaurants, removeDocument, writeRestaurant,
} from "../services/restaurantIndex";

async function reindex() {
  let succeeded = 0;
  let skipped = 0;
  let failed = 0;
  try {
    await connectDB();
    await ensureRestaurantIndex();
    const restaurants = await Restaurant.find();
    const sourceIds = new Set(restaurants.map((r) => String(r._id)));
    const indexedIds = await findRestaurantIds({ match_all: {} });

    for (const restaurant of restaurants) {
      try {
        if (await writeRestaurant(restaurant)) succeeded++;
        else skipped++;
      } catch (error) {
        console.error(restaurant._id, error);
        failed++;
      }
    }

    for (const id of indexedIds) {
      if (sourceIds.has(id)) continue;
      if (await Restaurant.exists({ _id: id })) {
        skipped++;
        continue;
      }
      if (await removeDocument(id)) succeeded++;
      else skipped++;
    }
    await refreshRestaurants();
  } catch (error) {
    console.error(error);
    failed++;
  } finally {
    console.log({ succeeded, skipped, failed });
    if (failed) process.exitCode = 1;
    await mongoose.disconnect();
  }
}

reindex();
