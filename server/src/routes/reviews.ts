import { Router } from "express";
import { param } from "express-validator";
import { mongo, Types } from "mongoose";

import { authenticate, authorize } from "../middleware/auth";
import { lockRestaurant } from "../middleware/restaurantLock";
import Reservation from "../models/Reservation";
import Restaurant from "../models/Restaurant";
import Review from "../models/Review";
import { getRatingSummaries } from "../services/ratings";
import { AuthRequest } from "../types";
import { parsePagination } from "../utils/pagination";
import { restaurantParamValidation } from "../utils/reservationValidation";
import { getOptionalUser, handleReservationError, validateRequest } from "./reservationHelpers";

const router = Router({ mergeParams: true });
const customer = [authenticate, authorize("customer")];
const reviewIdValidation = param("reviewId").isMongoId().withMessage("Invalid review ID");
const duplicate = { error: "You have already reviewed this restaurant." };

type Author = { userId: { firstName: string } | null };

function publicReview({ _id, rating, comment, userId, createdAt, updatedAt }: Author & {
  _id: Types.ObjectId;
  rating: number;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return { _id, rating, comment, authorName: userId?.firstName || "Guest", createdAt, updatedAt };
}

const hasCompletedVisit = (restaurantId: string, userId: string) =>
  Reservation.exists({ restaurantId, userId, status: "completed" });

router.use(restaurantParamValidation, validateRequest);

router.get("/", async (req: AuthRequest, res) => {
  res.set("Cache-Control", "private, no-store");
  const pagination = parsePagination(req.query, 5, 20);
  if (!pagination) {
    res.status(400).json({ error: "Invalid review page or limit." });
    return;
  }

  try {
    const restaurantId = req.params.restaurantId.toLowerCase();
    if (!await Restaurant.exists({ _id: restaurantId, isActive: true })) {
      res.status(404).json({ error: "Restaurant not found" });
      return;
    }

    const { page, limit, offset } = pagination;
    const user = getOptionalUser(req);
    const [reviews, ratings, mine] = await Promise.all([
      Review.find({ restaurantId })
        .sort({ createdAt: -1, _id: -1 })
        .skip(offset).limit(limit)
        .populate<Author>("userId", "firstName"),
      getRatingSummaries([restaurantId]),
      user?.role === "customer"
        ? Review.findOne({ restaurantId, userId: user.id }).populate<Author>("userId", "firstName")
        : null,
    ]);
    const summary = ratings.get(restaurantId)!;
    const canCreate = user?.role === "customer" && !mine && Boolean(await hasCompletedVisit(restaurantId, user.id));

    res.json({
      reviews: reviews.map(publicReview),
      summary, page, limit, total: summary.reviewCount,
      myReview: mine ? publicReview(mine) : null,
      canCreate,
    });
  } catch (error) {
    handleReservationError(error, res);
  }
});

const writeReview = lockRestaurant("restaurantId", async (req, res) => {
  const { restaurantId, reviewId } = req.params;
  const userId = req.user!.id;
  const filter = { restaurantId, userId };
  try {
    if (!await Restaurant.exists({ _id: restaurantId, isActive: true })) {
      res.status(404).json({ error: "Restaurant not found" });
      return;
    }

    if (req.method === "DELETE") {
      const result = await Review.deleteOne({ ...filter, _id: reviewId });
      if (!result.deletedCount) {
        res.status(404).json({ error: "Review not found" });
        return;
      }
      res.json({ message: "Review deleted" });
      return;
    }

    const { rating, comment } = req.body;
    const text = typeof comment === "string" ? comment.trim() : "";
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 ||
        !text || text.length > 500 || Object.keys(req.body).length !== 2) {
      res.status(400).json({ error: "Provide a whole rating from 1 to 5 and a comment of 1–500 characters." });
      return;
    }

    let review;
    if (reviewId) {
      review = await Review.findOneAndUpdate(
        { ...filter, _id: reviewId }, { rating, comment }, { new: true, runValidators: true }
      );
      if (!review) {
        res.status(404).json({ error: "Review not found" });
        return;
      }
    } else {
      if (await Review.exists(filter)) {
        res.status(409).json(duplicate);
        return;
      }
      if (!await hasCompletedVisit(restaurantId, userId)) {
        res.status(403).json({ error: "A completed reservation is required to review this restaurant." });
        return;
      }
      review = await Review.create({ ...filter, rating, comment });
    }

    const populated = await review.populate<Author>("userId", "firstName");
    res.status(reviewId ? 200 : 201).json({ review: publicReview(populated) });
  } catch (error) {
    if (error instanceof mongo.MongoServerError && error.code === 11000) {
      res.status(409).json(duplicate);
      return;
    }
    handleReservationError(error, res);
  }
});

router.post("/", customer, writeReview);
router.put("/:reviewId", customer, reviewIdValidation, validateRequest, writeReview);
router.delete("/:reviewId", customer, reviewIdValidation, validateRequest, writeReview);

export default router;
