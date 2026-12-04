import { body, param } from "express-validator";
import { restaurantIdValidation } from "./restaurantValidation";

export const tableIdValidation = [
  ...restaurantIdValidation,

  param("tableId")
    .isMongoId()
    .withMessage("Invalid table ID"),
];

export const createTableValidation = [
  ...restaurantIdValidation,

  body("tableNumber")
    .isString()
    .bail()
    .trim()
    .notEmpty()
    .isLength({ max: 20 })
    .withMessage("Table number must be 1-20 characters"),

  body("capacity")
    .isInt({ min: 1 })
    .withMessage("Capacity must be a positive integer")
    .toInt(),
];

export const updateTableValidation = [
  ...tableIdValidation,

  body("tableNumber")
    .optional()
    .isString()
    .bail()
    .trim()
    .notEmpty()
    .isLength({ max: 20 })
    .withMessage("Table number must be 1-20 characters"),

  body("capacity")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Capacity must be a positive integer")
    .toInt(),
];

export const updateTableStatusValidation = [
  ...tableIdValidation,

  body("isActive")
    .custom((value) => typeof value === "boolean")
    .withMessage("isActive must be a boolean"),
];

export const tableConfigurationsValidation = [
  body("configurations")
    .isArray({ min: 1, max: 100 })
    .bail()
    .custom((configurations) => {
      const total = configurations.reduce(
        (sum: number, config: any) =>
          sum + Number(config?.quantity),
        0
      );

      if (!Number.isFinite(total) || total > 200) {
        throw new Error(
          "Cannot create more than 200 tables at once"
        );
      }

      return true;
    }),

  body("configurations.*.capacity")
    .isInt({ min: 1 })
    .withMessage("Capacity must be a positive integer")
    .toInt(),

  body("configurations.*.quantity")
    .isInt({ min: 1, max: 200 })
    .withMessage("Quantity must be between 1 and 200")
    .toInt(),
];

export const bulkCreateTablesValidation = [
  ...restaurantIdValidation,
  ...tableConfigurationsValidation,
];