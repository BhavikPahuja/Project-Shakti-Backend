import mongoose from "mongoose";

const disasterThresholdSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Threshold name is required"],
      unique: true,
      trim: true,
    },
    type: {
      type: String,
      required: [true, "Threshold type is required"],
      enum: {
        values: [
          "rainfall",
          "temperature",
          "wind_speed",
          "humidity",
          "pressure",
        ],
        message:
          "Type must be one of: rainfall, temperature, wind_speed, humidity, pressure",
      },
    },
    value: {
      type: Number,
      required: [true, "Threshold value is required"],
    },
    unit: {
      type: String,
      required: [true, "Unit is required"],
      trim: true,
    },
    riskPoints: {
      type: Number,
      required: [true, "Risk points are required"],
      min: [0, "Risk points cannot be negative"],
    },
    description: {
      type: String,
      trim: true,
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

const DisasterThreshold = mongoose.model(
  "DisasterThreshold",
  disasterThresholdSchema
);

export default DisasterThreshold;
