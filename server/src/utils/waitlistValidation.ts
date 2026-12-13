
import { body, param, query } from "express-validator";
import { isValidDateString, TIME_PATTERN } from "./time";
import { WAITLIST_STATUSES } from "../models/Waitlist";

export const joinWaitlistValidation = [
  body("restaurantId")
    .isMongoId()
    .withMessage("Invalid restaurant ID"),

  body("date")
    .isString()
    .bail()
    .custom((value: string) => isValidDateString(value))
    .withMessage("Date must be a valid date in YYYY-MM-DD format"),

  body("time")
    .isString()
    .bail()
    .matches(TIME_PATTERN)
    .withMessage("Time must use HH:mm format"),

  body("partySize")
    .isInt({ min: 1, max: 50 })
    .withMessage("Party size must be between 1 and 50")
    .toInt(),
];

export const waitlistIdValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid waitlist ID"),
];

export const restaurantWaitlistValidation = [
  param("restaurantId")
    .isMongoId()
    .withMessage("Invalid restaurant ID"),

  query("date")
    .optional()
    .isString()
    .bail()
    .custom((value: string) => isValidDateString(value))
    .withMessage("Date must be a valid date in YYYY-MM-DD format"),

  query("status")
    .optional()
    .isIn([...WAITLIST_STATUSES])
    .withMessage("Invalid waitlist status"),
];
