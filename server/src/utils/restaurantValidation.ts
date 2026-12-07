import { body, param } from "express-validator";

export const restaurantIdValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid restaurant ID"),
];

const restaurantFields = (isUpdate: boolean) => {
  const field = (name: string) =>
    isUpdate ? body(name).optional() : body(name);

  return [
    field("name")
      .isString()
      .bail()
      .trim()
      .notEmpty()
      .isLength({ max: 100 })
      .withMessage("Restaurant name must be 1-100 characters"),

    body("description")
      .optional()
      .isString()
      .bail()
      .trim()
      .isLength({ max: 2000 })
      .withMessage("Description cannot exceed 2000 characters"),

    field("cuisine")
      .isArray({ min: 1 })
      .withMessage("At least one cuisine type is required"),

    body("cuisine.*")
      .isString()
      .bail()
      .trim()
      .notEmpty()
      .withMessage("Cuisine type cannot be empty"),

    field("priceRange")
      .isInt({ min: 1, max: 4 })
      .withMessage("Price range must be between 1 and 4")
      .toInt(),

    field("address")
      .isObject()
      .withMessage("A valid address is required"),

    ...["street", "city", "state", "zipCode"].map((key) =>
      body(`address.${key}`)
        .if(body("address").exists())
        .isString()
        .bail()
        .trim()
        .notEmpty()
        .withMessage(`${key} is required`)
    ),

    body("address.country")
      .optional()
      .isString()
      .bail()
      .trim()
      .notEmpty(),

    field("phone")
      .isString()
      .bail()
      .trim()
      .matches(/^[\d\s\-+()]+$/)
      .withMessage("Please provide a valid phone number"),

    body("email")
      .optional()
      .custom((value) => {
        if (isUpdate && value === null) {
          return true;
        }
    
        if (typeof value !== "string") {
          throw new Error("Please provide a valid email");
        }
    
        return true;
      })
      .bail()
      .if((value) => value !== null)
      .trim()
      .isEmail()
      .withMessage("Please provide a valid email"),

    body("images")
      .optional()
      .isArray()
      .withMessage("Images must be an array"),

    body("images.*")
      .isString()
      .bail()
      .isURL({
        protocols: ["http", "https"],
        require_protocol: true,
      })
      .withMessage("Invalid image URL"),

    field("businessHours")
      .isArray({ min: 7, max: 7 })
      .withMessage("Business hours must contain seven days"),

    body("businessHours.*.dayOfWeek")
      .isInt({ min: 0, max: 6 })
      .withMessage("Invalid day of week")
      .toInt(),

    body("businessHours.*.isClosed")
      .custom((value) => typeof value === "boolean")
      .withMessage("isClosed must be a boolean"),

    body("businessHours.*.periods")
      .isArray()
      .withMessage("Periods must be an array"),

    body("businessHours.*.periods.*.open")
      .matches(/^([01]\d|2[0-3]):[0-5]\d$/)
      .withMessage("Invalid opening time"),

    body("businessHours.*.periods.*.close")
      .matches(/^([01]\d|2[0-3]):[0-5]\d$/)
      .withMessage("Invalid closing time"),

    body("reservationDuration")
      .optional()
      .isInt({ min: 30, max: 240 })
      .bail()
      .toInt()
      .custom((value) => value % 30 === 0)
      .withMessage(
        "Reservation duration must be a multiple of 30 minutes"
      ),

    body("timezone")
      .optional()
      .isString()
      .bail()
      .custom((value) => {
        try {
          new Intl.DateTimeFormat("en-US", {
            timeZone: value,
          });
          return true;
        } catch {
          throw new Error("Invalid timezone");
        }
      }),
  ];
};

export const createRestaurantValidation =
  restaurantFields(false);

export const updateRestaurantValidation = [
  ...restaurantIdValidation,
  ...restaurantFields(true),
];

export const updateRestaurantStatusValidation = [
  ...restaurantIdValidation,

  body("isActive")
    .custom((value) => typeof value === "boolean")
    .withMessage("isActive must be a boolean"),
];