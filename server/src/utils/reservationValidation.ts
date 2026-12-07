import { body, param, query } from "express-validator";
import { isValidDateString, TIME_PATTERN } from "./time";

const dateRule = (field: ReturnType<typeof body>) =>
  field
    .isString()
    .bail()
    .custom((value: string) => isValidDateString(value))
    .withMessage("Date must be a valid date in YYYY-MM-DD format");

const timeRule = (field: ReturnType<typeof body>) =>
  field
    .isString()
    .bail()
    .matches(TIME_PATTERN)
    .withMessage("Time must use HH:mm format");

const partySizeRule = (field: ReturnType<typeof body>) =>
  field
    .isInt({ min: 1, max: 50 })
    .withMessage("Party size must be between 1 and 50")
    .toInt();

const specialRequestsRule = (field: ReturnType<typeof body>) =>
  field
    .isString()
    .withMessage("Special requests must be text")
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Special requests cannot exceed 500 characters");

export const reservationIdValidation = [
  param("id").isMongoId().withMessage("Invalid reservation ID"),
];

export const restaurantParamValidation = [
  param("restaurantId").isMongoId().withMessage("Invalid restaurant ID"),
];

export const availabilityQueryValidation = [
  ...restaurantParamValidation,
  query("date")
    .isString()
    .bail()
    .custom((value: string) => isValidDateString(value))
    .withMessage("Date must be a valid date in YYYY-MM-DD format"),
  query("partySize")
    .isInt({ min: 1, max: 50 })
    .withMessage("Party size must be between 1 and 50")
    .toInt(),
  query("excludeReservationId")
    .optional()
    .isMongoId()
    .withMessage("Invalid reservation ID"),
];

export const createReservationValidation = [
  body("restaurantId").isMongoId().withMessage("Invalid restaurant ID"),
  dateRule(body("date")),
  timeRule(body("time")),
  partySizeRule(body("partySize")),
  specialRequestsRule(body("specialRequests").optional()),
];

export const modifyReservationValidation = [
  ...reservationIdValidation,
  dateRule(body("date").optional()),
  timeRule(body("time").optional()),
  partySizeRule(body("partySize").optional()),
  specialRequestsRule(body("specialRequests").optional()),
];

export const cancelReservationValidation = [
  ...reservationIdValidation,
  body("reason")
    .optional()
    .isString()
    .bail()
    .trim()
    .isLength({ max: 300 })
    .withMessage("Reason cannot exceed 300 characters"),
];

export const reservationOutcomeValidation = [
  ...reservationIdValidation,
  body("status")
    .isIn(["completed", "no_show", "confirmed"])
    .withMessage("Status must be completed, no_show or confirmed"),
];

export const reassignTableValidation = [
  ...reservationIdValidation,
  body("tableId").isMongoId().withMessage("Invalid table ID"),
];

export const myReservationsQueryValidation = [
  query("scope")
    .optional()
    .isIn(["upcoming", "past", "all"])
    .withMessage("Scope must be upcoming, past or all"),
];

export const restaurantReservationsQueryValidation = [
  ...restaurantParamValidation,
  query("date")
    .optional()
    .isString()
    .bail()
    .custom((value: string) => isValidDateString(value))
    .withMessage("Date must be a valid date in YYYY-MM-DD format"),
  query("status")
    .optional()
    .isIn(["confirmed", "cancelled", "completed", "no_show"])
    .withMessage("Invalid status"),
];
