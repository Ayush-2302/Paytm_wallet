import mongoose, { Schema, type InferSchemaType } from "mongoose";

const AuditLogSchema = new Schema(
  {
    logId: { type: String, required: true, unique: true },
    workerId: { type: String, required: true, index: true },
    actor: {
      type: String,
      required: true,
      enum: ["WORKER", "PLATFORM", "SYSTEM", "AI_ADVISORY"],
    },
    action: {
      type: String,
      required: true,
      enum: [
        "CONSENT_UPDATED",
        "PAYOUT_WEBHOOK",
        "BATCH_PAYOUT",
        "MERCHANT_PAYMENT",
        "ALLOCATION_RECOMMENDED",
        "ALLOCATION_APPROVED",
        "ALLOCATION_MODIFIED",
        "ALLOCATION_REJECTED",
        "SCENARIO_APPLIED",
        "WALLET_RESET",
        "RECONCILIATION_CHECK",
        "AI_MODE_TOGGLED",
      ],
    },
    summary: { type: String, required: true },
    details: { type: Schema.Types.Mixed, default: {} },
    aiDegraded: { type: Boolean, default: false },
  },
  { timestamps: true }
);

AuditLogSchema.index({ workerId: 1, createdAt: -1 });

export type AuditLogDoc = InferSchemaType<typeof AuditLogSchema>;

export const AuditLog =
  mongoose.models.AuditLog || mongoose.model("AuditLog", AuditLogSchema);
