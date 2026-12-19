import mongoose, { Schema, type InferSchemaType } from "mongoose";

const WalletAccountSchema = new Schema(
  {
    workerId: { type: String, required: true, unique: true, index: true },
    totalBalancePaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: "totalBalancePaise must be an integer",
      },
    },
    pockets: {
      fuel: { type: Number, required: true, min: 0 },
      maintenance: { type: Number, required: true, min: 0 },
      bills: { type: Number, required: true, min: 0 },
      emergency: { type: Number, required: true, min: 0 },
      free: { type: Number, required: true, min: 0 },
    },
    reconciliationVersion: { type: Number, default: 1 },
    lastReconciledAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export type WalletAccountDoc = InferSchemaType<typeof WalletAccountSchema>;

export const WalletAccount =
  mongoose.models.WalletAccount ||
  mongoose.model("WalletAccount", WalletAccountSchema);
