import { Types } from "mongoose";
import Table from "../models/Table";

export interface TableConfiguration {
  capacity: number;
  quantity: number;
}

export const bulkCreateTables = async (
  restaurantId: Types.ObjectId,
  configurations: TableConfiguration[]
) => {
  const existingTables = await Table.find({
    restaurantId,
  }).select("tableNumber");

  const usedNumbers = new Set(
    existingTables.map((table) => table.tableNumber)
  );

  const newTables: {
    _id: Types.ObjectId;
    restaurantId: Types.ObjectId;
    tableNumber: string;
    capacity: number;
    isActive: boolean;
  }[] = [];

  let nextNumber = 1;

  for (const config of configurations) {
    for (let i = 0; i < config.quantity; i++) {
      let tableNumber: string;

      do {
        tableNumber = `T${String(nextNumber).padStart(3, "0")}`;
        nextNumber++;
      } while (usedNumbers.has(tableNumber));

      usedNumbers.add(tableNumber);

      newTables.push({
        _id: new Types.ObjectId(),
        restaurantId,
        tableNumber,
        capacity: config.capacity,
        isActive: true,
      });
    }
  }

  try {
    return await Table.insertMany(newTables, {
      ordered: true,
    });
  } catch (error) {
    try {
      await Table.deleteMany({
        restaurantId,
        _id: {
          $in: newTables.map((table) => table._id),
        },
      });
    } catch (rollbackError) {
      console.error(
        "Bulk table creation rollback failed:",
        restaurantId,
        rollbackError
      );
    }
  
    throw error;
  }
};

export const getTableSummary = async (
  restaurantId: Types.ObjectId
) => {
  const tables = await Table.find({
    restaurantId,
    isActive: true,
  }).select("capacity");

  const capacityMap = new Map<number, number>();

  let totalCapacity = 0;

  for (const table of tables) {
    totalCapacity += table.capacity;

    capacityMap.set(
      table.capacity,
      (capacityMap.get(table.capacity) || 0) + 1
    );
  }

  const configurations = Array.from(
    capacityMap.entries()
  )
    .map(([capacity, quantity]) => ({
      capacity,
      quantity,
    }))
    .sort((a, b) => a.capacity - b.capacity);

  return {
    totalTables: tables.length,
    totalCapacity,
    configurations,
  };
};