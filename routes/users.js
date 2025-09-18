import express from "express";
import User from "../models/User.js";
import StudentProgress from "../models/StudentProgress.js";
import { authenticateToken, authorize } from "../middleware/auth.js";

const router = express.Router();

// @route   GET /api/users/:role
// @desc    Get users by role
// @access  Private (teachers and admins only)
router.get(
  "/:role",
  authenticateToken,
  authorize("teacher", "admin"),
  async (req, res) => {
    try {
      const { role } = req.params;
      const { page = 1, limit = 10, search = "" } = req.query;

      // Validate role
      const validRoles = ["student", "teacher", "parent", "admin"];
      if (!validRoles.includes(role)) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid role. Must be one of: student, teacher, parent, admin",
        });
      }

      // Build query
      const query = { role };
      if (search) {
        query.$or = [
          { name: { $regex: search, $options: "i" } },
          { email: { $regex: search, $options: "i" } },
        ];
      }

      // Calculate pagination
      const skip = (parseInt(page) - 1) * parseInt(limit);

      // Get users with pagination
      const users = await User.find(query)
        .select("-password")
        .skip(skip)
        .limit(parseInt(limit))
        .sort({ createdAt: -1 });

      // Get total count for pagination
      const total = await User.countDocuments(query);

      // If role is student, include progress data
      let usersWithProgress = users;
      if (role === "student") {
        usersWithProgress = await Promise.all(
          users.map(async (user) => {
            const progress = await StudentProgress.findOne({
              student: user._id,
            });
            return {
              ...user.toJSON(),
              progress: progress || {
                completion_score: 0,
                daily_streak: 0,
                totalTasksCompleted: 0,
                level: 1,
              },
            };
          })
        );
      }

      res.json({
        success: true,
        data: {
          users: usersWithProgress,
          pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(total / parseInt(limit)),
            totalUsers: total,
            hasNext: skip + users.length < total,
            hasPrev: parseInt(page) > 1,
          },
        },
      });
    } catch (error) {
      console.error("Get users error:", error);
      res.status(500).json({
        success: false,
        message: "Server error while fetching users",
      });
    }
  }
);

// @route   GET /api/users/profile/:userId
// @desc    Get user profile by ID
// @access  Private
router.get("/profile/:userId", authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;

    // Check if user can access this profile
    if (
      req.user.role !== "admin" &&
      req.user.role !== "teacher" &&
      req.user._id.toString() !== userId
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    const user = await User.findById(userId).select("-password");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Include progress data if user is a student
    let userWithProgress = user.toJSON();
    if (user.role === "student") {
      const progress = await StudentProgress.findOne({ student: userId });
      userWithProgress.progress = progress || {
        completion_score: 0,
        daily_streak: 0,
        totalTasksCompleted: 0,
        level: 1,
      };
    }

    res.json({
      success: true,
      data: {
        user: userWithProgress,
      },
    });
  } catch (error) {
    console.error("Get user profile error:", error);
    res.status(500).json({
      success: false,
      message: "Server error while fetching user profile",
    });
  }
});

// @route   PUT /api/users/profile/:userId
// @desc    Update user profile
// @access  Private
router.put("/profile/:userId", authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const { name, email } = req.body;

    // Check if user can update this profile
    if (req.user.role !== "admin" && req.user._id.toString() !== userId) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Update fields if provided
    if (name) user.name = name.trim();
    if (email) {
      // Check if email is already taken by another user
      const existingUser = await User.findOne({
        email: email.toLowerCase(),
        _id: { $ne: userId },
      });
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: "Email is already taken",
        });
      }
      user.email = email.toLowerCase().trim();
    }

    await user.save();

    res.json({
      success: true,
      message: "Profile updated successfully",
      data: {
        user: user.toJSON(),
      },
    });
  } catch (error) {
    console.error("Update profile error:", error);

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
      message: "Server error while updating profile",
    });
  }
});

// @route   DELETE /api/users/:userId
// @desc    Delete user (admin only)
// @access  Private (admin only)
router.delete(
  "/:userId",
  authenticateToken,
  authorize("admin"),
  async (req, res) => {
    try {
      const { userId } = req.params;

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      // Delete related student progress if user is a student
      if (user.role === "student") {
        await StudentProgress.findOneAndDelete({ student: userId });
      }

      await User.findByIdAndDelete(userId);

      res.json({
        success: true,
        message: "User deleted successfully",
      });
    } catch (error) {
      console.error("Delete user error:", error);
      res.status(500).json({
        success: false,
        message: "Server error while deleting user",
      });
    }
  }
);

export default router;
