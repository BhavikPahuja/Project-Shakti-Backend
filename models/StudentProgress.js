import mongoose from "mongoose";

const studentProgressSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Student reference is required"],
      unique: true,
    },
    tasks: [
      {
        task: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Task",
        },
        completedAt: {
          type: Date,
        },
        pointsEarned: {
          type: Number,
          default: 0,
        },
      },
    ],
    completion_score: {
      type: Number,
      default: 0,
      min: [0, "Score cannot be negative"],
    },
    daily_streak: {
      type: Number,
      default: 0,
      min: [0, "Streak cannot be negative"],
    },
    lastActiveDate: {
      type: Date,
      default: Date.now,
    },
    totalTasksCompleted: {
      type: Number,
      default: 0,
      min: [0, "Total tasks cannot be negative"],
    },
    averageScore: {
      type: Number,
      default: 0,
      min: [0, "Average score cannot be negative"],
      max: [100, "Average score cannot exceed 100"],
    },
    badges: [
      {
        name: String,
        earnedAt: {
          type: Date,
          default: Date.now,
        },
        description: String,
      },
    ],
    level: {
      type: Number,
      default: 1,
      min: [1, "Level cannot be less than 1"],
    },
  },
  {
    timestamps: true,
  }
);

// Calculate streak based on activity
studentProgressSchema.methods.updateStreak = function () {
  const today = new Date();
  const lastActive = new Date(this.lastActiveDate);
  const daysDiff = Math.floor((today - lastActive) / (1000 * 60 * 60 * 24));

  if (daysDiff === 1) {
    this.daily_streak += 1;
  } else if (daysDiff > 1) {
    this.daily_streak = 1;
  }

  this.lastActiveDate = today;
};

// Calculate level based on total score
studentProgressSchema.methods.updateLevel = function () {
  this.level = Math.floor(this.completion_score / 100) + 1;
};

const StudentProgress = mongoose.model(
  "StudentProgress",
  studentProgressSchema
);

export default StudentProgress;
