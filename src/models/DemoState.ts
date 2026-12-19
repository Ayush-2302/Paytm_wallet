import mongoose, { Schema, type InferSchemaType } from "mongoose";

const DemoStateSchema = new Schema(
  {
    workerId: { type: String, required: true, unique: true },
    activeScenario: {
      type: String,
      enum: ["DEFAULT", "A", "B", "C", "D", "E"],
      default: "A",
    },
    scenarioLabel: {
      type: String,
      default: "Scenario A: Normal Weekly Payout & Healthy Allocation",
    },
  },
  { timestamps: true }
);

export type DemoStateDoc = InferSchemaType<typeof DemoStateSchema>;

export const DemoState =
  mongoose.models.DemoState || mongoose.model("DemoState", DemoStateSchema);
