import mongoose, { Schema, type InferSchemaType } from "mongoose";

const PocketsSubSchema = new Schema(
  {
    fuel: { type: Number, required: true },
    maintenance: { type: Number, required: true },
    bills: { type: Number, required: true },
    emergency: { type: Number, required: true },
    free: { type: Number, required: true },
  },
  { _id: false }
);

const AllocationRecommendationSchema = new Schema(
  {
    recommendationId: { type: String, required: true, unique: true },
    workerId: { type: String, required: true, index: true },
    forecastId: { type: String, required: true },
    status: {
      type: String,
      required: true,
      enum: ["PENDING", "APPROVED", "MODIFIED", "REJECTED"],
      default: "PENDING",
    },
    triggerReason: { type: String, required: true },
    totalBalanceAtCreationPaise: { type: Number, required: true },
    recommendedPockets: { type: PocketsSubSchema, required: true },
    approvedPockets: { type: PocketsSubSchema, default: undefined },
    baselineStaticPockets: { type: PocketsSubSchema, required: true },
    explanationEn: { type: String, required: true },
    explanationHi: { type: String, required: true },
    aiMode: {
      type: String,
      required: true,
      enum: ["GEMINI_LIVE", "OLLAMA_FALLBACK", "DEGRADED_FALLBACK"],
    },
    degradedReason: { type: String, default: null },
    cached: { type: Boolean, default: false },
    decidedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

AllocationRecommendationSchema.index({ workerId: 1, createdAt: -1 });

export type AllocationRecommendationDoc = InferSchemaType<
  typeof AllocationRecommendationSchema
>;

if (
  process.env.NODE_ENV !== "production" &&
  mongoose.models.AllocationRecommendation
) {
  mongoose.deleteModel("AllocationRecommendation");
}

export const AllocationRecommendation =
  mongoose.models.AllocationRecommendation ||
  mongoose.model("AllocationRecommendation", AllocationRecommendationSchema);
