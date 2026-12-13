import { Router, Response } from "express";
import mongoose from "mongoose";
import { validationResult } from "express-validator";

import Restaurant from "../models/Restaurant";
import Table from "../models/Table";

import { authenticate, authorize } from "../middleware/auth";
import { AuthRequest } from "../types";

import {
  restaurantIdValidation,
  createRestaurantValidation,
  updateRestaurantValidation,
  updateRestaurantStatusValidation,
} from "../utils/restaurantValidation";

import {
  tableConfigurationsValidation,
} from "../utils/tableValidation";

import {
  bulkCreateTables,
  getTableSummary,
} from "../services/tableService";

import { loadCards, parseSearch, rankRestaurants } from "../services/restaurantSearch";
import { findRestaurantIds, syncRestaurant } from "../services/restaurantIndex";
import { lockRestaurant } from "../middleware/restaurantLock";

import {
  countUpcomingReservationsForRestaurant,
  countReservationsOutsideHours,
  invalidateAvailability,
} from "../services/reservationService";

const router = Router();


// Allowed restaurant fields
const editableFields = [
  "name",
  "description",
  "cuisine",
  "priceRange",
  "address",
  "phone",
  "email",
  "images",
  "businessHours",
  "reservationDuration",
  "timezone",
] as const;


// Extract allowed fields from request body
const getRestaurantData = (body: Record<string, any>) => {
  const data: Record<string, any> = {};

  for (const field of editableFields) {
    if (body[field] !== undefined) {
      data[field] = body[field];
    }
  }

  return data;
};


// Handle database errors
const handleError = (error: unknown, res: Response): void => {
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

  console.error("Restaurant API error:", error);

  res.status(500).json({
    error: "Server error",
  });
};


// GET /api/restaurants
// Get all active restaurants
router.get(
  "/",
  async (_req: AuthRequest, res: Response): Promise<void> => {
    try {
      const restaurants = await Restaurant.find({
        isActive: true,
      })
        .select("-ownerId")
        .sort({ createdAt: -1 });

      res.json({ restaurants });
    } catch (error) {
      handleError(error, res);
    }
  }
);


// GET /api/restaurants/mine
// Get restaurants owned by the current user
router.get(
  "/mine",
  authenticate,
  authorize("owner"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const restaurants = await Restaurant.find({
        ownerId: req.user!.id,
      }).sort({ createdAt: -1 });

      const restaurantsWithSummary = await Promise.all(
        restaurants.map(async (restaurant) => {
          const summary = await getTableSummary(
            restaurant._id as mongoose.Types.ObjectId
          );

          return {
            ...restaurant.toObject(),
            ...summary,
          };
        })
      );

      res.json({
        restaurants: restaurantsWithSummary,
      });
    } catch (error) {
      handleError(error, res);
    }
  }
);


// GET /api/restaurants/:id/manage
// Get restaurant details for its owner
router.get(
  "/:id/manage",
  authenticate,
  authorize("owner"),
  restaurantIdValidation,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const errors = validationResult(req);

      if (!errors.isEmpty()) {
        res.status(400).json({ errors: errors.array() });
        return;
      }

      const restaurant = await Restaurant.findOne({
        _id: req.params.id,
        ownerId: req.user!.id,
      });

      if (!restaurant) {
        res.status(404).json({
          error: "Restaurant not found",
        });
        return;
      }

      const summary = await getTableSummary(
        restaurant._id as mongoose.Types.ObjectId
      );

      res.json({
        restaurant: {
          ...restaurant.toObject(),
          ...summary,
        },
      });
    } catch (error) {
      handleError(error, res);
    }
  }
);


router.get("/search", async (req, res) => {
  const search = parseSearch(req.query);
  if (!search) {
    res.status(400).json({ error: "Invalid search filters or pagination." });
    return;
  }

  let ids: string[];
  try {
    ids = await findRestaurantIds(search.query);
  } catch (error) {
    console.error("Restaurant search failed:", error);
    res.status(503).json({ error: "Restaurant search is temporarily unavailable." });
    return;
  }

  try {
    res.json(rankRestaurants(await loadCards(ids), search));
  } catch (error) {
    handleError(error, res);
  }
});

// GET /api/restaurants/:id
// Get public restaurant details
router.get(
  "/:id",
  restaurantIdValidation,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const errors = validationResult(req);

      if (!errors.isEmpty()) {
        res.status(400).json({ errors: errors.array() });
        return;
      }

      const restaurant = await Restaurant.findOne({
        _id: req.params.id,
        isActive: true,
      }).select("-ownerId");

      if (!restaurant) {
        res.status(404).json({
          error: "Restaurant not found",
        });
        return;
      }

      res.json({ restaurant });
    } catch (error) {
      handleError(error, res);
    }
  }
);


// POST /api/restaurants
// Create restaurant and its initial tables
router.post(
  "/",
  authenticate,
  authorize("owner"),
  createRestaurantValidation,
  tableConfigurationsValidation,
  async (req: AuthRequest, res: Response): Promise<void> => {
    let restaurantId: mongoose.Types.ObjectId | undefined;

    try {
      const errors = validationResult(req);

      if (!errors.isEmpty()) {
        res.status(400).json({ errors: errors.array() });
        return;
      }

      const restaurantData = getRestaurantData(req.body);

      const restaurant = new Restaurant({
        ...restaurantData,
        ownerId: req.user!.id,
        slotInterval: 30,
        isActive: false,
      });

      await restaurant.validate();

      restaurantId =
        restaurant._id as mongoose.Types.ObjectId;

      await restaurant.save();

      const tables = await bulkCreateTables(
        restaurantId,
        req.body.configurations
      );

      const summary = await getTableSummary(restaurantId);

      res.status(201).json({
        message: "Restaurant created successfully",
        restaurant: {
          ...restaurant.toObject(),
          ...summary,
        },
        tables,
      });
    } catch (error) {

      // Manual rollback for standalone MongoDB
      if (restaurantId) {
        try {
          await Table.deleteMany({
            restaurantId,
          });

          await Restaurant.deleteOne({
            _id: restaurantId,
            ownerId: req.user!.id,
          });
        } catch (rollbackError) {
          console.error(
            "Restaurant creation rollback failed:",
            restaurantId,
            rollbackError
          );
        }
      }

      handleError(error, res);
    }
  }
);


// PUT /api/restaurants/:id
// Update restaurant information
router.put(
  "/:id",
  authenticate,
  authorize("owner"),
  updateRestaurantValidation,
  lockRestaurant("id", async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const errors = validationResult(req);

      if (!errors.isEmpty()) {
        res.status(400).json({ errors: errors.array() });
        return;
      }

      const restaurant = await Restaurant.findOne({
        _id: req.params.id,
        ownerId: req.user!.id,
      });

      if (!restaurant) {
        res.status(404).json({
          error: "Restaurant not found",
        });
        return;
      }

      const restaurantData = getRestaurantData(req.body);

      if (Object.keys(restaurantData).length === 0) {
        res.status(400).json({
          error: "No valid fields provided for update",
        });
        return;
      }

      // Booking settings can change as long as upcoming reservations
      // stay valid. Existing reservations keep their own start/end times,
      // so a new reservationDuration only applies to new bookings.
      if (
        restaurantData.timezone !== undefined &&
        restaurantData.timezone !== restaurant.timezone
      ) {
        const upcoming = await countUpcomingReservationsForRestaurant(
          restaurant._id as mongoose.Types.ObjectId
        );

        if (upcoming > 0) {
          res.status(409).json({
            error: `The time zone cannot be changed while there are ${upcoming} upcoming reservations`,
          });
          return;
        }
      }

      if (restaurantData.businessHours !== undefined) {
        const outside = await countReservationsOutsideHours(
          restaurant._id as mongoose.Types.ObjectId,
          restaurantData.businessHours
        );

        if (outside > 0) {
          res.status(409).json({
            error: `These hours would leave ${outside} upcoming reservation${outside === 1 ? "" : "s"} outside opening times. Cancel or move them first.`,
          });
          return;
        }
      }

      if (restaurantData.email === null) {
        restaurant.set("email", undefined);
        delete restaurantData.email;
      }

      restaurant.set(restaurantData);

      await restaurant.save();

      await invalidateAvailability(restaurant._id as mongoose.Types.ObjectId);
      await syncRestaurant(restaurant);

      res.json({
        message: "Restaurant updated successfully",
        restaurant,
      });
    } catch (error) {
      handleError(error, res);
    }
  })
);


// PATCH /api/restaurants/:id/status
// Activate or deactivate a restaurant
router.patch(
  "/:id/status",
  authenticate,
  authorize("owner"),
  updateRestaurantStatusValidation,
  lockRestaurant("id", async (req: AuthRequest, res: Response): Promise<void> => {    try {
      const errors = validationResult(req);

      if (!errors.isEmpty()) {
        res.status(400).json({ errors: errors.array() });
        return;
      }

      const restaurant = await Restaurant.findOne({
        _id: req.params.id,
        ownerId: req.user!.id,
      });

      if (!restaurant) {
        res.status(404).json({
          error: "Restaurant not found",
        });
        return;
      }

      const { isActive } = req.body;

      if (restaurant.isActive && !isActive) {
        const upcoming = await countUpcomingReservationsForRestaurant(
          restaurant._id as mongoose.Types.ObjectId
        );

        if (upcoming > 0) {
          res.status(409).json({
            error: `This restaurant has ${upcoming} upcoming reservation${upcoming === 1 ? "" : "s"}. Cancel them before deactivating it.`,
          });
          return;
        }
      }

      if (isActive) {
        const activeTableCount = await Table.countDocuments({
          restaurantId: restaurant._id,
          isActive: true,
        });

        if (activeTableCount === 0) {
          res.status(400).json({
            error:
              "Restaurant must have at least one active table",
          });
          return;
        }

        const hasOpenDay = restaurant.businessHours.some(
          (day) => !day.isClosed && day.periods.length > 0
        );

        if (!hasOpenDay) {
          res.status(400).json({
            error:
              "Restaurant must have at least one open business day",
          });
          return;
        }
      }

      restaurant.isActive = isActive;

      await restaurant.save();
      await syncRestaurant(restaurant);

      res.json({
        message: isActive
          ? "Restaurant activated successfully"
          : "Restaurant deactivated successfully",
        restaurant,
      });
    } catch (error) {
      handleError(error, res);
    }
  })
);

export default router;