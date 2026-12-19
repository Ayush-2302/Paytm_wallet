import mongoose, { Schema, type InferSchemaType } from "mongoose";

const PlatformBatchSchema = new Schema(
  {
    batchId: { type: String, required: true, unique: true },
    platformName: { type: String, required: true },
    idempotencyKey: { type: String, required: true, unique: true },
    totalAmountPaise: { type: Number, required: true, min: 0 },
    workerCount: { type: Number, required: true, min: 1 },
    items: [
      {
        workerId: String,
        workerLabel: String,
        amountPaise: Number,
        status: String,
        ledgerEntryId: String,
      },
    ],
    reconciled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export type PlatformBatchDoc = InferSchemaType<typeof PlatformBatchSchema>;

export const PlatformBatch =
  mongoose.models.PlatformBatch ||
  mongoose.model("PlatformBatch", PlatformBatchSchema);
