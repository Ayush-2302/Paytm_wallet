import mongoose, { Schema, type InferSchemaType } from "mongoose";

const WorkerProfileSchema = new Schema(
  {
    workerId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    phoneMasked: { type: String, required: true },
    city: { type: String, required: true },
    vehicleType: { type: String, required: true },
    platforms: { type: [String], required: true },
    kycTier: {
      type: String,
      enum: ["FULL_KYC_PPI_SIMULATED"],
      default: "FULL_KYC_PPI_SIMULATED",
    },
    aiEnabled: { type: Boolean, default: true },
    preferredLanguage: { type: String, enum: ["en", "hi"], default: "en" },
    consent: {
      forecasting: { type: Boolean, default: true },
      aiClassification: { type: Boolean, default: true },
      bfsiDiscovery: { type: Boolean, default: true },
      platformDataShare: { type: Boolean, default: true },
      updatedAt: { type: Date, default: Date.now },
    },
    staticAllocationRatios: {
      fuel: { type: Number, default: 0.15 },
      maintenance: { type: Number, default: 0.1 },
      bills: { type: Number, default: 0.25 },
      emergency: { type: Number, default: 0.15 },
      free: { type: Number, default: 0.35 },
    },
  },
  { timestamps: true }
);

export type WorkerProfileDoc = InferSchemaType<typeof WorkerProfileSchema>;

export const WorkerProfile =
  mongoose.models.WorkerProfile ||
  mongoose.model("WorkerProfile", WorkerProfileSchema);
