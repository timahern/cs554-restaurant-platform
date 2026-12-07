import { Router, Response, NextFunction } from "express";
import mongoose from "mongoose";
import { validationResult } from "express-validator";

import Restaurant from "../models/Restaurant";
import Table from "../models/Table";

import { authenticate, authorize } from "../middleware/auth";
import { AuthRequest } from "../types";

import {
  tableRestaurantIdValidation,
  tableIdValidation,
  createTableValidation,
  updateTableValidation,
  updateTableStatusValidation,
  bulkCreateTablesValidation,
} from "../utils/tableValidation";

import {
  bulkCreateTables,
  getTableSummary,
} from "../services/tableService";

import { lockRestaurant } from "../middleware/restaurantLock";

import {
  countCapacityConflicts,
  countUpcomingReservationsForTable,
  tableHasReservationHistory,
  invalidateAvailability,
} from "../services/reservationService";

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

// An active restaurant must keep at least one active table
const isLastActiveTable = async (
  restaurantId: string,
  tableId: string
): Promise<boolean> => {
  const otherActive = await Table.countDocuments({
    restaurantId,
    isActive: true,
    _id: { $ne: tableId },
  });

  return otherActive === 0;
};

const router = Router({ mergeParams: true });


// Handle database errors
const handleError = (
  error: unknown,
  res: Response
): void => {
  if (error instanceof mongoose.Error.ValidationError) {
    res.status(400).json({
      errors: Object.values(error.errors).map((err) => ({
        msg: err.message,
        path: err.path,
      })),
    });
    return;
  }

  if (error instanceof mongoose.Error.CastError) {
    res.status(400).json({
      error: "Invalid data format",
    });
    return;
  }

  if ((error as any)?.code === 11000) {
    res.status(409).json({
      error: "Table number already exists in this restaurant",
    });
    return;
  }

  console.error("Table API error:", error);

  res.status(500).json({
    error: "Server error",
  });
};


// Check request validation
const validateRequest = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    res.status(400).json({
      errors: errors.array(),
    });
    return;
  }

  next();
};


// Check restaurant ownership
const checkRestaurantOwnership = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const restaurant = await Restaurant.findOne({
      _id: req.params.restaurantId,
      ownerId: req.user!.id,
    });

    if (!restaurant) {
      res.status(404).json({
        error: "Restaurant not found",
      });
      return;
    }

    res.locals.restaurant = restaurant;

    next();
  } catch (error) {
    handleError(error, res);
  }
};

const lockTableWrite = (
    handler: (
      req: AuthRequest,
      res: Response
    ) => Promise<void>
  ) => {
    return lockRestaurant(
      "restaurantId",
      async (req, res) => {
        const restaurant = await Restaurant.findOne({
          _id: req.params.restaurantId,
          ownerId: req.user!.id,
        });

        if (!restaurant) {
          res.status(404).json({
            error: "Restaurant not found",
          });
          return;
        }

        res.locals.restaurant = restaurant;

        await handler(req, res);
      }
    );
  };

// All table routes require owner authentication
router.use(authenticate, authorize("owner"));


// GET /api/restaurants/:restaurantId/tables
// Get all tables
router.get(
  "/",
  tableRestaurantIdValidation,
  validateRequest,
  checkRestaurantOwnership,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const tables = await Table.find({
        restaurantId: req.params.restaurantId,
      }).sort({ tableNumber: 1 });

      res.json({ tables });
    } catch (error) {
      handleError(error, res);
    }
  }
);


// GET /api/restaurants/:restaurantId/tables/summary
// Get active table summary
router.get(
  "/summary",
  tableRestaurantIdValidation,
  validateRequest,
  checkRestaurantOwnership,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const restaurantId = new mongoose.Types.ObjectId(
        req.params.restaurantId
      );

      const summary = await getTableSummary(restaurantId);

      res.json({ summary });
    } catch (error) {
      handleError(error, res);
    }
  }
);


// POST /api/restaurants/:restaurantId/tables
// Create a single table
router.post(
  "/",
  createTableValidation,
  validateRequest,
  checkRestaurantOwnership,
  lockTableWrite(async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { tableNumber, capacity } = req.body;

      const table = await Table.create({
        restaurantId: req.params.restaurantId,
        tableNumber,
        capacity,
        isActive: true,
      });

      res.status(201).json({
        message: "Table created successfully",
        table,
      });
    } catch (error) {
      handleError(error, res);
    }
  })
);


// POST /api/restaurants/:restaurantId/tables/bulk
// Create multiple tables
router.post(
  "/bulk",
  bulkCreateTablesValidation,
  validateRequest,
  checkRestaurantOwnership,
  lockTableWrite(async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const restaurantId = new mongoose.Types.ObjectId(
        req.params.restaurantId
      );

      const tables = await bulkCreateTables(
        restaurantId,
        req.body.configurations
      );

      const summary = await getTableSummary(restaurantId);

      res.status(201).json({
        message: "Tables created successfully",
        tables,
        summary,
      });
    } catch (error) {
      handleError(error, res);
    }
  })
);


// PUT /api/restaurants/:restaurantId/tables/:tableId
// Update table number or capacity
router.put(
  "/:tableId",
  updateTableValidation,
  validateRequest,
  checkRestaurantOwnership,
  lockTableWrite(async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const restaurant = res.locals.restaurant;

      const table = await Table.findOne({
        _id: req.params.tableId,
        restaurantId: req.params.restaurantId,
      });

      if (!table) {
        res.status(404).json({
          error: "Table not found",
        });
        return;
      }

      const { tableNumber, capacity } = req.body;

      if (
        tableNumber === undefined &&
        capacity === undefined
      ) {
        res.status(400).json({
          error: "No valid fields provided for update",
        });
        return;
      }

      const capacityChanged =
        capacity !== undefined &&
        capacity !== table.capacity;

      // A capacity reduction cannot strand upcoming parties
      if (capacityChanged && capacity < table.capacity) {
        const conflicts = await countCapacityConflicts(
          table._id as mongoose.Types.ObjectId,
          capacity
        );

        if (conflicts > 0) {
          res.status(409).json({
            error: `This table has ${plural(conflicts, "upcoming reservation")} for parties larger than ${capacity}. Move or cancel them first.`,
          });
          return;
        }
      }

      if (tableNumber !== undefined) {
        table.tableNumber = tableNumber;
      }

      if (capacity !== undefined) {
        table.capacity = capacity;
      }

      await table.save();

      await invalidateAvailability(req.params.restaurantId);

      res.json({
        message: "Table updated successfully",
        table,
      });
    } catch (error) {
      handleError(error, res);
    }
  })
);


// PATCH /api/restaurants/:restaurantId/tables/:tableId/status
// Activate or deactivate a table
router.patch(
  "/:tableId/status",
  updateTableStatusValidation,
  validateRequest,
  checkRestaurantOwnership,
  lockTableWrite(async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const restaurant = res.locals.restaurant;

      const table = await Table.findOne({
        _id: req.params.tableId,
        restaurantId: req.params.restaurantId,
      });

      if (!table) {
        res.status(404).json({
          error: "Table not found",
        });
        return;
      }

      const { isActive } = req.body;

      if (table.isActive && !isActive) {
        const upcoming = await countUpcomingReservationsForTable(
          table._id as mongoose.Types.ObjectId
        );

        if (upcoming > 0) {
          res.status(409).json({
            error: `This table has ${plural(upcoming, "upcoming reservation")}. Move or cancel them before deactivating it.`,
          });
          return;
        }

        if (
          restaurant.isActive &&
          (await isLastActiveTable(req.params.restaurantId, req.params.tableId))
        ) {
          res.status(409).json({
            error:
              "An active restaurant must keep at least one active table",
          });
          return;
        }
      }

      table.isActive = isActive;

      await table.save();

      await invalidateAvailability(req.params.restaurantId);

      res.json({
        message: isActive
          ? "Table activated successfully"
          : "Table deactivated successfully",
        table,
      });
    } catch (error) {
      handleError(error, res);
    }
  })
);


// DELETE /api/restaurants/:restaurantId/tables/:tableId
// Delete a table
router.delete(
  "/:tableId",
  tableIdValidation,
  validateRequest,
  checkRestaurantOwnership,
  lockTableWrite(async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const restaurant = res.locals.restaurant;

      const table = await Table.findOne({
        _id: req.params.tableId,
        restaurantId: req.params.restaurantId,
      });

      if (!table) {
        res.status(404).json({
          error: "Table not found",
        });
        return;
      }

      // Tables referenced by any reservation (past or upcoming) are kept
      // so reservation history stays intact; they can be deactivated.
      if (await tableHasReservationHistory(table._id as mongoose.Types.ObjectId)) {
        res.status(409).json({
          error:
            "This table has reservation history and cannot be deleted. Deactivate it instead.",
        });
        return;
      }

      if (
        restaurant.isActive &&
        table.isActive &&
        (await isLastActiveTable(req.params.restaurantId, req.params.tableId))
      ) {
        res.status(409).json({
          error:
            "An active restaurant must keep at least one active table",
        });
        return;
      }

      await table.deleteOne();

      await invalidateAvailability(req.params.restaurantId);

      res.json({
        message: "Table deleted successfully",
      });
    } catch (error) {
      handleError(error, res);
    }
  })
);

export default router;