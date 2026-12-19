import mongoose, { Schema, type InferSchemaType } from "mongoose";

const LedgerEntrySchema = new Schema(
  {
    entryId: { type: String, required: true, unique: true },
    workerId: { type: String, required: true, index: true },
    idempotencyKey: { type: String, required: true, unique: true },
    type: {
      type: String,
      required: true,
      enum: [
        "PAYOUT_CREDIT",
        "BATCH_PAYOUT_CREDIT",
        "MERCHANT_DEBIT",
        "POCKET_REALLOCATION",
      ],
    },
    direction: {
      type: String,
      required: true,
      enum: ["CREDIT", "DEBIT", "INTERNAL"],
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: "amountPaise must be an integer",
      },
    },
    preferredPocket: String,
    pocket: {
      type: String,
      required: true,
      enum: ["fuel", "maintenance", "bills", "emergency", "free", "multi"],
    },
    pocketDeltas: {
      fuel: { type: Number, default: 0 },
      maintenance: { type: Number, default: 0 },
      bills: { type: Number, default: 0 },
      emergency: { type: Number, default: 0 },
      free: { type: Number, default: 0 },
    },
    balanceAfterPaise: { type: Number, required: true, min: 0 },
    description: { type: String, required: true },
    rawDescription: { type: String, required: true },
    merchantName: { type: String, default: "" },
    platformName: { type: String, default: "" },
    category: {
      type: String,
      required: true,
      enum: [
        "PLATFORM_PAYOUT",
        "FUEL",
        "MAINTENANCE",
        "UTILITY_BILL",
        "GROCERY_HOUSEHOLD",
        "FOOD_SNACK",
        "MEDICAL_EMERGENCY",
        "ALLOCATION_TRANSFER",
        "OTHER",
      ],
    },
    classificationSource: {
      type: String,
      required: true,
      enum: ["GEMINI_LLM", "OLLAMA_LLM", "DETERMINISTIC_FALLBACK", "SYSTEM"],
    },
    classificationConfidence: { type: Number, default: 1 },
    isSynthetic: { type: Boolean, default: false, index: true },
    occurredAt: { type: Date, required: true, index: true },
  },
  { timestamps: true }
);

LedgerEntrySchema.index({ workerId: 1, occurredAt: -1 });
LedgerEntrySchema.index({ workerId: 1, direction: 1, occurredAt: -1 });

export type LedgerEntryDoc = InferSchemaType<typeof LedgerEntrySchema>;

if (process.env.NODE_ENV !== "production" && mongoose.models.LedgerEntry) {
  mongoose.deleteModel("LedgerEntry");
}

export const LedgerEntry =
  mongoose.models.LedgerEntry ||
  mongoose.model("LedgerEntry", LedgerEntrySchema);
