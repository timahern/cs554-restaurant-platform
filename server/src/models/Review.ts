import mongoose, { Schema } from "mongoose";

const reviewSchema = new Schema(
  {
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true,
      immutable: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
    comment: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

reviewSchema.index({ restaurantId: 1, userId: 1 }, { unique: true });
reviewSchema.index({ restaurantId: 1, createdAt: -1, _id: -1 });

export default mongoose.model("Review", reviewSchema);
