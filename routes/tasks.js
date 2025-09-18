import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import Task from "../models/Task.js";
import StudentProgress from "../models/StudentProgress.js";
import User from "../models/User.js";
import {
  authenticateToken,
  authorize,
  authorizeStudentOrOwn,
} from "../middleware/auth.js";

const router = express.Router();

// Create uploads directory if it doesn't exist
const uploadsDir = "uploads";
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, "task-" + uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024, // 5MB default
  },
  fileFilter: (req, file, cb) => {
    // Allow only image files
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(
      path.extname(file.originalname).toLowerCase()
    );
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error("Only image files are allowed (jpeg, jpg, png, gif, webp)"));
    }
  },
});

// @route   POST /api/tasks/submit
// @desc    Submit a completed task with geo-tagged photo
// @access  Private (students only)
router.post(
  "/submit",
  authenticateToken,
  authorize("student"),
  upload.single("photo"),
  async (req, res) => {
    try {
      const { taskName, description, latitude, longitude, address } = req.body;

      // Validation
      if (!taskName || !description) {
        return res.status(400).json({
          success: false,
          message: "Task name and description are required",
        });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Photo is required for task submission",
        });
      }

      if (!latitude || !longitude) {
        return res.status(400).json({
          success: false,
          message: "Geo-location (latitude and longitude) is required",
        });
      }

      // Create task
      const task = new Task({
        taskName: taskName.trim(),
        description: description.trim(),
        student: req.user._id,
        completion_status: "completed",
        submissionDate: new Date(),
        photoUrl: `/uploads/${req.file.filename}`,
        geoLocation: {
          latitude: parseFloat(latitude),
          longitude: parseFloat(longitude),
          address: address || "",
        },
        points: calculateTaskPoints(taskName), // Calculate points based on task complexity
      });

      await task.save();

      // Update student progress
      await updateStudentProgress(req.user._id, task);

      res.status(201).json({
        success: true,
        message: "Task submitted successfully",
        data: {
          task,
        },
      });
    } catch (error) {
      console.error("Task submission error:", error);

      // Clean up uploaded file if task creation failed
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }

      if (error.name === "ValidationError") {
        const errors = Object.values(error.errors).map((err) => err.message);
        return res.status(400).json({
          success: false,
          message: "Validation error",
          errors,
        });
      }

      res.status(500).json({
        success: false,
        message: "Server error during task submission",
      });
    }
  }
);

// @route   GET /api/tasks/student/:studentId
// @desc    Get tasks for a specific student
// @access  Private
router.get(
  "/student/:studentId",
  authenticateToken,
  authorizeStudentOrOwn,
  async (req, res) => {
    try {
      const { studentId } = req.params;
      const { page = 1, limit = 10, status = "all" } = req.query;

      // Build query
      const query = { student: studentId };
      if (status !== "all") {
        query.completion_status = status;
      }

      // Calculate pagination
      const skip = (parseInt(page) - 1) * parseInt(limit);

      // Get tasks with pagination
      const tasks = await Task.find(query)
        .populate("student", "name email")
        .populate("verifiedBy", "name email")
        .skip(skip)
        .limit(parseInt(limit))
        .sort({ createdAt: -1 });

      // Get total count
      const total = await Task.countDocuments(query);

      res.json({
        success: true,
        data: {
          tasks,
          pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(total / parseInt(limit)),
            totalTasks: total,
            hasNext: skip + tasks.length < total,
            hasPrev: parseInt(page) > 1,
          },
        },
      });
    } catch (error) {
      console.error("Get student tasks error:", error);
      res.status(500).json({
        success: false,
        message: "Server error while fetching tasks",
      });
    }
  }
);

// @route   GET /api/tasks/all
// @desc    Get all tasks (teachers and admins only)
// @access  Private (teachers and admins only)
router.get(
  "/all",
  authenticateToken,
  authorize("teacher", "admin"),
  async (req, res) => {
    try {
      const { page = 1, limit = 10, status = "all", search = "" } = req.query;

      // Build query
      const query = {};
      if (status !== "all") {
        query.completion_status = status;
      }

      // Add search functionality
      if (search) {
        query.$or = [
          { taskName: { $regex: search, $options: "i" } },
          { description: { $regex: search, $options: "i" } },
        ];
      }

      // Calculate pagination
      const skip = (parseInt(page) - 1) * parseInt(limit);

      // Get tasks with populated student info
      const tasks = await Task.find(query)
        .populate("student", "name email role")
        .populate("verifiedBy", "name email")
        .skip(skip)
        .limit(parseInt(limit))
        .sort({ createdAt: -1 });

      // Get total count
      const total = await Task.countDocuments(query);

      res.json({
        success: true,
        data: {
          tasks,
          pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(total / parseInt(limit)),
            totalTasks: total,
            hasNext: skip + tasks.length < total,
            hasPrev: parseInt(page) > 1,
          },
        },
      });
    } catch (error) {
      console.error("Get all tasks error:", error);
      res.status(500).json({
        success: false,
        message: "Server error while fetching tasks",
      });
    }
  }
);

// @route   PUT /api/tasks/:taskId/verify
// @desc    Verify a task (teachers and admins only)
// @access  Private (teachers and admins only)
router.put(
  "/:taskId/verify",
  authenticateToken,
  authorize("teacher", "admin"),
  async (req, res) => {
    try {
      const { taskId } = req.params;
      const { feedback, points } = req.body;

      const task = await Task.findById(taskId);
      if (!task) {
        return res.status(404).json({
          success: false,
          message: "Task not found",
        });
      }

      // Update task
      task.completion_status = "verified";
      task.verifiedBy = req.user._id;
      task.verificationDate = new Date();
      if (feedback) task.feedback = feedback.trim();
      if (points !== undefined) task.points = parseInt(points);

      await task.save();

      // Update student progress with verified points
      await updateStudentProgress(task.student, task, true);

      await task.populate([
        { path: "student", select: "name email" },
        { path: "verifiedBy", select: "name email" },
      ]);

      res.json({
        success: true,
        message: "Task verified successfully",
        data: {
          task,
        },
      });
    } catch (error) {
      console.error("Task verification error:", error);
      res.status(500).json({
        success: false,
        message: "Server error during task verification",
      });
    }
  }
);

// @route   DELETE /api/tasks/:taskId
// @desc    Delete a task
// @access  Private (admin or task owner)
router.delete("/:taskId", authenticateToken, async (req, res) => {
  try {
    const { taskId } = req.params;

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    // Check permissions
    if (
      req.user.role !== "admin" &&
      task.student.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    // Delete uploaded photo
    if (task.photoUrl) {
      const photoPath = path.join(process.cwd(), task.photoUrl);
      if (fs.existsSync(photoPath)) {
        fs.unlinkSync(photoPath);
      }
    }

    await Task.findByIdAndDelete(taskId);

    res.json({
      success: true,
      message: "Task deleted successfully",
    });
  } catch (error) {
    console.error("Delete task error:", error);
    res.status(500).json({
      success: false,
      message: "Server error while deleting task",
    });
  }
});

// Helper function to calculate task points
function calculateTaskPoints(taskName) {
  const taskLower = taskName.toLowerCase();

  // Simple point calculation based on task complexity keywords
  if (taskLower.includes("emergency") || taskLower.includes("rescue")) {
    return 50;
  } else if (taskLower.includes("preparation") || taskLower.includes("drill")) {
    return 30;
  } else if (
    taskLower.includes("awareness") ||
    taskLower.includes("education")
  ) {
    return 20;
  } else {
    return 10; // Default points
  }
}

// Helper function to update student progress
async function updateStudentProgress(studentId, task, isVerified = false) {
  try {
    let progress = await StudentProgress.findOne({ student: studentId });

    if (!progress) {
      progress = new StudentProgress({ student: studentId });
    }

    // Add task to progress
    const existingTaskIndex = progress.tasks.findIndex(
      (t) => t.task.toString() === task._id.toString()
    );

    if (existingTaskIndex === -1) {
      progress.tasks.push({
        task: task._id,
        completedAt: task.submissionDate || new Date(),
        pointsEarned: isVerified ? task.points : 0,
      });
    } else if (isVerified) {
      progress.tasks[existingTaskIndex].pointsEarned = task.points;
    }

    // Update totals
    progress.totalTasksCompleted = progress.tasks.length;
    progress.completion_score = progress.tasks.reduce(
      (total, t) => total + t.pointsEarned,
      0
    );

    // Calculate average score
    if (progress.totalTasksCompleted > 0) {
      progress.averageScore =
        progress.completion_score / progress.totalTasksCompleted;
    }

    // Update streak and level
    progress.updateStreak();
    progress.updateLevel();

    await progress.save();
  } catch (error) {
    console.error("Error updating student progress:", error);
  }
}

export default router;
