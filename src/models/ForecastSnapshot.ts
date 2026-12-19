import mongoose, { Schema, type InferSchemaType } from "mongoose";

const ForecastSnapshotSchema = new Schema(
  {
    forecastId: { type: String, required: true, unique: true },
    workerId: { type: String, required: true, index: true },
    horizonDays: { type: Number, required: true },
    aiEnabled: { type: Boolean, required: true },
    modelType: {
      type: String,
      required: true,
      enum: ["SEASONAL_HOLT_EWMA_REGRESSION", "HISTORICAL_AVERAGE_BASELINE"],
    },
    dailyForecast: [
      {
        date: String,
        dayLabel: String,
        predictedIncomePaise: Number,
        predictedExpensePaise: Number,
        lowerBoundIncomePaise: Number,
        upperBoundIncomePaise: Number,
        projectedNetPaise: Number,
        projectedCumulativeBalancePaise: Number,
        scheduledObligationLabel: String,
      },
    ],
    projected14dIncomePaise: { type: Number, required: true },
    projected14dObligationsPaise: { type: Number, required: true },
    projected14dNetPaise: { type: Number, required: true },
    shortageRisk: {
      type: String,
      required: true,
      enum: ["NONE", "MODERATE", "HIGH"],
    },
    shortageAmountPaise: { type: Number, required: true },
    shortageDate: { type: String, default: null },
    recent7dAvgIncomePaise: { type: Number, required: true },
    prior30dAvgIncomePaise: { type: Number, required: true },
    incomeDeltaPct: { type: Number, required: true },
    evaluation: {
      trainDays: Number,
      testDays: Number,
      modelMaePaise: Number,
      modelRmsePaise: Number,
      modelMapePct: Number,
      baselineMaePaise: Number,
      baselineRmsePaise: Number,
      baselineMapePct: Number,
      maeImprovementPct: Number,
      evaluationNote: String,
    },
    scenarioTag: { type: String, default: "DEFAULT" },
  },
  { timestamps: true }
);

ForecastSnapshotSchema.index({ workerId: 1, createdAt: -1 });

export type ForecastSnapshotDoc = InferSchemaType<
  typeof ForecastSnapshotSchema
>;

export const ForecastSnapshot =
  mongoose.models.ForecastSnapshot ||
  mongoose.model("ForecastSnapshot", ForecastSnapshotSchema);
