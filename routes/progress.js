import express from "express";
import StudentProgress from "../models/StudentProgress.js";
import Task from "../models/Task.js";
import User from "../models/User.js";
import {
  authenticateToken,
  authorizeStudentOrOwn,
} from "../middleware/auth.js";

const router = express.Router();

// @route   GET /api/progress/:studentId
// @desc    Get progress data for a specific student
// @access  Private
router.get(
  "/:studentId",
  authenticateToken,
  authorizeStudentOrOwn,
  async (req, res) => {
    try {
      const { studentId } = req.params;

      // Verify student exists
      const student = await User.findById(studentId);
      if (!student) {
        return res.status(404).json({
          success: false,
          message: "Student not found",
        });
      }

      if (student.role !== "student") {
        return res.status(400).json({
          success: false,
          message: "User is not a student",
        });
      }

      // Get or create progress
      let progress = await StudentProgress.findOne({ student: studentId })
        .populate("student", "name email")
        .populate("tasks.task");

      if (!progress) {
        progress = new StudentProgress({ student: studentId });
        await progress.save();
        await progress.populate("student", "name email");
      }

      // Get additional statistics
      const totalTasks = await Task.countDocuments({ student: studentId });
      const completedTasks = await Task.countDocuments({
        student: studentId,
        completion_status: { $in: ["completed", "verified"] },
      });
      const verifiedTasks = await Task.countDocuments({
        student: studentId,
        completion_status: "verified",
      });
      const pendingTasks = await Task.countDocuments({
        student: studentId,
        completion_status: "pending",
      });

      // Get recent tasks (last 5)
      const recentTasks = await Task.find({ student: studentId })
        .populate("verifiedBy", "name email")
        .sort({ createdAt: -1 })
        .limit(5);

      // Calculate completion percentage
      const completionPercentage =
        totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      // Get weekly progress (last 7 days)
      const weeklyProgress = await getWeeklyProgress(studentId);

      res.json({
        success: true,
        data: {
          progress,
          statistics: {
            totalTasks,
            completedTasks,
            verifiedTasks,
            pendingTasks,
            completionPercentage,
          },
          recentTasks,
          weeklyProgress,
        },
      });
    } catch (error) {
      console.error("Get student progress error:", error);
      res.status(500).json({
        success: false,
        message: "Server error while fetching progress",
      });
    }
  }
);

// @route   GET /api/progress/:studentId/detailed
// @desc    Get detailed progress with task history
// @access  Private
router.get(
  "/:studentId/detailed",
  authenticateToken,
  authorizeStudentOrOwn,
  async (req, res) => {
    try {
      const { studentId } = req.params;
      const { page = 1, limit = 10 } = req.query;

      // Get progress
      const progress = await StudentProgress.findOne({
        student: studentId,
      }).populate("student", "name email");

      if (!progress) {
        return res.status(404).json({
          success: false,
          message: "Progress not found",
        });
      }

      // Get paginated task history
      const skip = (parseInt(page) - 1) * parseInt(limit);
      const tasks = await Task.find({ student: studentId })
        .populate("verifiedBy", "name email")
        .skip(skip)
        .limit(parseInt(limit))
        .sort({ createdAt: -1 });

      const totalTasks = await Task.countDocuments({ student: studentId });

      // Get monthly progress chart data
      const monthlyProgress = await getMonthlyProgress(studentId);

      res.json({
        success: true,
        data: {
          progress,
          tasks,
          pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(totalTasks / parseInt(limit)),
            totalTasks,
            hasNext: skip + tasks.length < totalTasks,
            hasPrev: parseInt(page) > 1,
          },
          monthlyProgress,
        },
      });
    } catch (error) {
      console.error("Get detailed progress error:", error);
      res.status(500).json({
        success: false,
        message: "Server error while fetching detailed progress",
      });
    }
  }
);

// @route   POST /api/progress/:studentId/badge
// @desc    Award a badge to a student (teachers and admins only)
// @access  Private (teachers and admins only)
router.post("/:studentId/badge", authenticateToken, async (req, res) => {
  try {
    const { studentId } = req.params;
    const { name, description } = req.body;

    // Check permissions
    if (req.user.role !== "teacher" && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Access denied. Only teachers and admins can award badges.",
      });
    }

    if (!name || !description) {
      return res.status(400).json({
        success: false,
        message: "Badge name and description are required",
      });
    }

    // Get or create progress
    let progress = await StudentProgress.findOne({ student: studentId });
    if (!progress) {
      progress = new StudentProgress({ student: studentId });
    }

    // Check if badge already exists
    const existingBadge = progress.badges.find((badge) => badge.name === name);
    if (existingBadge) {
      return res.status(400).json({
        success: false,
        message: "Student already has this badge",
      });
    }

    // Add badge
    progress.badges.push({
      name: name.trim(),
      description: description.trim(),
      earnedAt: new Date(),
    });

    await progress.save();

    res.json({
      success: true,
      message: "Badge awarded successfully",
      data: {
        badge: progress.badges[progress.badges.length - 1],
      },
    });
  } catch (error) {
    console.error("Award badge error:", error);
    res.status(500).json({
      success: false,
      message: "Server error while awarding badge",
    });
  }
});

// Helper function to get weekly progress
async function getWeeklyProgress(studentId) {
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  const weeklyTasks = await Task.find({
    student: studentId,
    createdAt: { $gte: weekAgo },
  }).sort({ createdAt: 1 });

  // Group by day
  const dailyProgress = {};
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split("T")[0];
    dailyProgress[dateStr] = 0;
  }

  weeklyTasks.forEach((task) => {
    const dateStr = task.createdAt.toISOString().split("T")[0];
    if (dailyProgress.hasOwnProperty(dateStr)) {
      dailyProgress[dateStr]++;
    }
  });

  return Object.entries(dailyProgress).map(([date, count]) => ({
    date,
    tasksCompleted: count,
  }));
}

// Helper function to get monthly progress
async function getMonthlyProgress(studentId) {
  const monthAgo = new Date();
  monthAgo.setMonth(monthAgo.getMonth() - 1);

  const monthlyTasks = await Task.find({
    student: studentId,
    createdAt: { $gte: monthAgo },
  }).sort({ createdAt: 1 });

  // Group by week
  const weeklyProgress = {};
  for (let i = 4; i >= 0; i--) {
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - i * 7);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay()); // Start of week
    const weekLabel = `Week ${5 - i}`;
    weeklyProgress[weekLabel] = {
      completed: 0,
      verified: 0,
      points: 0,
    };
  }

  monthlyTasks.forEach((task) => {
    const taskDate = new Date(task.createdAt);
    const weekStart = new Date(taskDate);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());

    const weeksAgo = Math.floor(
      (new Date() - weekStart) / (7 * 24 * 60 * 60 * 1000)
    );
    if (weeksAgo >= 0 && weeksAgo < 5) {
      const weekLabel = `Week ${5 - weeksAgo}`;
      if (weeklyProgress[weekLabel]) {
        weeklyProgress[weekLabel].completed++;
        if (task.completion_status === "verified") {
          weeklyProgress[weekLabel].verified++;
          weeklyProgress[weekLabel].points += task.points || 0;
        }
      }
    }
  });

  return Object.entries(weeklyProgress).map(([week, data]) => ({
    week,
    ...data,
  }));
}

export default router;
