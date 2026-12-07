import mongoose, { Schema, Document, Types } from "mongoose";

export interface ITableDocument extends Document {
  restaurantId: Types.ObjectId;
  tableNumber: string;
  capacity: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const tableSchema = new Schema<ITableDocument>(
  {
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true,
      immutable: true,
    },
    tableNumber: {
      type: String,
      required: [true, "Table number is required"],
      trim: true,
      uppercase: true,
      maxlength: [20, "Table number cannot exceed 20 characters"],
    },
    capacity: {
      type: Number,
      required: [true, "Table capacity is required"],
      min: [1, "Table capacity must be at least 1"],
      validate: {
        validator: Number.isInteger,
        message: "Table capacity must be an integer",
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

tableSchema.index(
  { restaurantId: 1, tableNumber: 1 },
  { unique: true }
);

tableSchema.index({
  restaurantId: 1,
  isActive: 1,
  capacity: 1,
});

const Table = mongoose.model<ITableDocument>(
  "Table",
  tableSchema
);

export default Table;