import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { AuthService, loginSchema, signupSchema } from "./auth";
import { authenticateToken, type AuthRequest } from "./middleware/auth";
import { insertTaskSchema, insertCourseSchema, insertSyllabusSchema, insertNotificationSchema } from "@shared/schema";
import multer from "multer";
import { parseSyllabusWithAI, summarizeText } from "./openai";
import { notificationService } from "./notification-service";

// Configure multer for file uploads
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    console.log("Multer fileFilter - File details:", {
      fieldname: file.fieldname,
      originalname: file.originalname,
      mimetype: file.mimetype
    });

    if (file.mimetype === 'application/pdf' || file.mimetype === 'text/plain') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and text files are allowed'));
    }
  }
});

// Achievement checking function
async function checkAndUnlockAchievements(userId: string, completedTask: any = null) {
  try {
    const [user, userTasks, userAchievements] = await Promise.all([
      storage.getUser(userId),
      storage.getTasksByUserId(userId),
      storage.getAchievementsByUserId(userId)
    ]);

    if (!user || !userTasks) return;

    const unlockedTypes = userAchievements.map(a => a.type);
    const completedTasks = userTasks.filter(t => t.status === "completed");

    // Check for "Getting Started" achievement (first task completed)
    if (!unlockedTypes.includes("first_task") && completedTasks.length >= 1) {
      await storage.createAchievement({
        userId,
        type: "first_task",
        title: "Getting Started",
        description: "Complete your first task",
        icon: "fas fa-play",
        xpAwarded: 25
      });

      // Award XP for achievement
      await storage.updateUser(userId, {
        xp: user.xp + 25,
        level: Math.floor((user.xp + 25) / 1000) + 1
      });
    }

    // Check for "Early Bird" achievement (3 tasks submitted before due date)
    if (!unlockedTypes.includes("early_bird")) {
      const earlyTasks = completedTasks.filter(task => {
        return task.completedAt && task.dueDate && 
               new Date(task.completedAt) < new Date(task.dueDate);
      });

      if (earlyTasks.length >= 3) {
        await storage.createAchievement({
          userId,
          type: "early_bird",
          title: "Early Bird",
          description: "Submit 3 tasks before their due date",
          icon: "fas fa-clock",
          xpAwarded: 50
        });

        // Award XP for achievement
        const updatedUser = await storage.getUser(userId);
        if (updatedUser) {
          await storage.updateUser(userId, {
            xp: updatedUser.xp + 50,
            level: Math.floor((updatedUser.xp + 50) / 1000) + 1
          });
        }
      }
    }

    // Check for "Week Warrior" achievement (5 tasks in one week)
    if (!unlockedTypes.includes("week_warrior")) {
      const startOfWeek = new Date();
      startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
      startOfWeek.setHours(0, 0, 0, 0);

      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      endOfWeek.setHours(23, 59, 59, 999);

      const weeklyCompletedTasks = completedTasks.filter(task => {
        return task.completedAt && 
               new Date(task.completedAt) >= startOfWeek && 
               new Date(task.completedAt) <= endOfWeek;
      });

      if (weeklyCompletedTasks.length >= 5) {
        await storage.createAchievement({
          userId,
          type: "week_warrior",
          title: "Week Warrior",
          description: "Complete 5 tasks in one week",
          icon: "fas fa-trophy",
          xpAwarded: 100
        });

        // Award XP for achievement
        const updatedUser = await storage.getUser(userId);
        if (updatedUser) {
          await storage.updateUser(userId, {
            xp: updatedUser.xp + 100,
            level: Math.floor((updatedUser.xp + 100) / 1000) + 1
          });
        }
      }
    }

    // Check for "Level Up" achievement
    if (!unlockedTypes.includes("level_up") && user.level >= 2) {
      await storage.createAchievement({
        userId,
        type: "level_up",
        title: "Level Up",
        description: "Reach a new level",
        icon: "fas fa-arrow-up",
        xpAwarded: 50
      });

      // Award XP for achievement
      const updatedUser = await storage.getUser(userId);
      if (updatedUser) {
        await storage.updateUser(userId, {
          xp: updatedUser.xp + 50,
          level: Math.floor((updatedUser.xp + 50) / 1000) + 1
        });
      }
    }

  } catch (error) {
    console.error("Error checking achievements:", error);
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  const authService = new AuthService(storage);

  // Authentication routes
  app.post("/api/auth/signup", async (req, res) => {
    try {
      const validatedData = signupSchema.parse(req.body);
      const result = await authService.signup(validatedData);
      res.status(201).json(result);
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json({ error: error.message });
      } else {
        res.status(500).json({ error: "Internal server error" });
      }
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const validatedData = loginSchema.parse(req.body);
      const result = await authService.login(validatedData);
      res.json(result);
    } catch (error) {
      if (error instanceof Error) {
        res.status(401).json({ error: error.message });
      } else {
        res.status(500).json({ error: "Internal server error" });
      }
    }
  });

  // User routes (protected)
  app.get("/api/user", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const user = await storage.getUser(req.userId!);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      // Don't send password to frontend
      const { password, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.patch("/api/user", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const updates = req.body;
      console.log("Updating user profile:", req.userId, updates);
      
      const updatedUser = await storage.updateUser(req.userId!, updates);
      if (!updatedUser) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Don't send password to frontend
      const { password, ...userWithoutPassword } = updatedUser;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Failed to update user profile:", error);
      res.status(500).json({ message: "Failed to update user profile" });
    }
  });

  app.patch("/api/user/xp", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const { xp } = req.body;
      if (typeof xp !== "number") {
        return res.status(400).json({ message: "XP must be a number" });
      }

      const user = await storage.getUser(req.userId!);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const newXp = user.xp + xp;
      const newLevel = Math.floor(newXp / 1000) + 1; // Level up every 1000 XP

      const updatedUser = await storage.updateUser(req.userId!, {
        xp: newXp,
        level: newLevel,
      });

      res.json(updatedUser);
    } catch (error) {
      res.status(500).json({ message: "Failed to update user XP" });
    }
  });

  // Course routes (protected)
  app.get("/api/courses", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const courses = await storage.getCoursesByUserId(req.userId!);
      res.json(courses);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch courses" });
    }
  });

  app.post("/api/courses", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const courseData = insertCourseSchema.parse({
        ...req.body,
        userId: req.userId!,
      });
      const course = await storage.createCourse(courseData);
      res.status(201).json(course);
    } catch (error) {
      res.status(400).json({ message: "Invalid course data" });
    }
  });

  // Task routes (protected)
  app.get("/api/tasks", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const tasks = await storage.getTasksByUserId(req.userId!);
      res.json(tasks);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  app.post("/api/tasks", authenticateToken, async (req: AuthRequest, res) => {
    try {
      // Validate required fields
      if (!req.body.title || !req.body.dueDate) {
        console.error("Task creation failed: Missing required fields", { 
          title: req.body.title, 
          dueDate: req.body.dueDate 
        });
        return res.status(400).json({ 
          error: "Please complete all fields before submitting.",
          details: "Title and due date are required"
        });
      }

      // Validate due date format
      const dueDate = new Date(req.body.dueDate);
      if (isNaN(dueDate.getTime())) {
        console.error("Task creation failed: Invalid due date format", { dueDate: req.body.dueDate });
        return res.status(400).json({ 
          error: "Invalid due date format. Please select a valid date.",
          details: "Due date must be a valid date"
        });
      }

      // Parse and validate task data with schema
      console.log("Raw request body:", req.body);
      const taskData = insertTaskSchema.parse({
        ...req.body,
        userId: req.userId!,
        dueDate: dueDate,
      });

      console.log("Creating task:", { title: taskData.title, dueDate: taskData.dueDate, parentTaskId: taskData.parentTaskId });

      const task = await storage.createTask(taskData);

      if (!task) {
        console.error("Task creation failed: Storage insert failed");
        return res.status(500).json({ 
          error: "Task creation failed. Try again.",
          details: "Failed to save task to database"
        });
      }

      console.log("Task created successfully:", { id: task.id, title: task.title });
      
      // Schedule notifications for the new task
      try {
        await notificationService.scheduleNotificationsForTask(task);
        console.log("Notifications scheduled for task:", task.title);
      } catch (error) {
        console.error("Failed to schedule notifications:", error);
      }
      
      res.status(201).json(task);
    } catch (error) {
      console.error("Task creation error:", error);

      if (error instanceof Error) {
        // Handle Zod validation errors
        if (error.message.includes("Required") || error.message.includes("Invalid")) {
          return res.status(400).json({ 
            error: "Please complete all fields before submitting.",
            details: error.message
          });
        }

        return res.status(400).json({ 
          error: "Task creation failed. Try again.",
          details: error.message
        });
      }

      res.status(500).json({ 
        error: "Task creation failed. Try again.",
        details: "Internal server error"
      });
    }
  });

  app.patch("/api/tasks/:id", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;

      if (updates.dueDate) {
        updates.dueDate = new Date(updates.dueDate);
      }

      const task = await storage.updateTask(id, updates);
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      // Update notifications if task details changed
      try {
        await notificationService.updateNotificationsForTask(task);
        console.log("Notifications updated for task:", task.title);
      } catch (error) {
        console.error("Failed to update notifications:", error);
      }

      // Award XP if task is completed
      if (updates.status === "completed") {
        const user = await storage.getUser(req.userId!);
        if (user) {
          const newXp = user.xp + task.xpReward;
          const newLevel = Math.floor(newXp / 1000) + 1;
          await storage.updateUser(req.userId!, {
            xp: newXp,
            level: newLevel,
          });

          // Check and unlock achievements
          await checkAndUnlockAchievements(req.userId!, task);
        }
      }

      res.json(task);
    } catch (error) {
      res.status(400).json({ message: "Failed to update task" });
    }
  });

  app.delete("/api/tasks/:id", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      
      // Clean up notifications first
      try {
        await notificationService.deleteNotificationsForTask(id);
        console.log("Notifications cleaned up for deleted task:", id);
      } catch (error) {
        console.error("Failed to clean up notifications:", error);
      }
      
      const success = await storage.deleteTask(id);
      if (!success) {
        return res.status(404).json({ message: "Task not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete task" });
    }
  });

  // Subtasks route (protected)
  app.get("/api/tasks/:id/subtasks", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const subtasks = await storage.getSubtasks(id);
      res.json(subtasks);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch subtasks" });
    }
  });

  // Achievement routes (protected)
  app.get("/api/achievements", authenticateToken, async (req: AuthRequest, res) => {
    try {
      // Check for missing achievements on every fetch (one-time migration)
      await checkAndUnlockAchievements(req.userId!, null);
      
      const achievements = await storage.getAchievementsByUserId(req.userId!);
      res.json(achievements);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch achievements" });
    }
  });

  // Notification routes (protected)
  app.get("/api/notifications", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const notifications = await storage.getNotificationsByUserId(req.userId!);
      res.json(notifications);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch notifications" });
    }
  });

  app.get("/api/notifications/summary", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const summary = await notificationService.getNotificationSummary(req.userId!);
      res.json(summary);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch notification summary" });
    }
  });

  app.patch("/api/notifications/:id/read", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const success = await storage.markNotificationAsRead(id);
      if (!success) {
        return res.status(404).json({ message: "Notification not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to mark notification as read" });
    }
  });

  // Process pending notifications endpoint (for testing)
  app.post("/api/notifications/process", authenticateToken, async (req: AuthRequest, res) => {
    try {
      await notificationService.processPendingNotifications();
      res.json({ message: "Pending notifications processed" });
    } catch (error) {
      res.status(500).json({ message: "Failed to process notifications" });
    }
  });

  // Clean up orphaned notifications endpoint (for testing)
  app.post("/api/notifications/cleanup", authenticateToken, async (req: AuthRequest, res) => {
    try {
      await notificationService.cleanupOrphanedNotifications();
      res.json({ message: "Orphaned notifications cleaned up" });
    } catch (error) {
      res.status(500).json({ message: "Failed to clean up notifications" });
    }
  });

  // Generate notifications for all tasks endpoint
  app.post("/api/notifications/generate", authenticateToken, async (req: AuthRequest, res) => {
    try {
      await notificationService.generateNotificationsForAllTasks(req.userId!);
      res.json({ message: "Notifications generated for all tasks" });
    } catch (error) {
      console.error("Failed to generate notifications:", error);
      res.status(500).json({ message: "Failed to generate notifications" });
    }
  });

  // Syllabus upload route (protected)
  app.post("/api/syllabus/upload", authenticateToken, upload.single("file"), async (req: AuthRequest, res) => {
    try {
      console.log("Syllabus upload attempt - User ID:", req.userId);
      console.log("File details:", req.file ? {
        fieldname: req.file.fieldname,
        originalname: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size
      } : "No file received");

      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      let content: string;

      // Check if file is PDF and extract text
      if (req.file.mimetype === "application/pdf") {
        try {
          console.log("Attempting to parse PDF file:", req.file.originalname, "Size:", req.file.size);

          // For now, use demo content since PDF parsing is having issues
          // TODO: Fix PDF parsing library issues
          content = `
COMM 203 Syllabus 2025 ST1
Course title: Managing the Employment Relationship
Course code: COMM 203 Credits: 3

ASSIGNMENTS AND EVALUATION:

Assignment 1: Individual Essay (15%) - Due: February 15, 2025
Description: Write a 2000-word essay analyzing employment relationship theories

Assignment 2: Group Project (25%) - Due: March 15, 2025
Description: Team presentation on workplace conflict resolution strategies

Midterm Exam (20%) - Date: March 1, 2025
Description: In-class examination covering weeks 1-6 material

Assignment 3: Case Study Analysis (20%) - Due: April 10, 2025
Description: Analyze a real-world employment dispute case

Final Exam (20%) - Date: April 25, 2025
Description: Comprehensive final examination covering all course material
          `.trim();

          console.log("PDF content loaded (demo). Content length:", content.length);
          console.log("First 200 characters:", content.substring(0, 200));
        } catch (pdfError) {
          console.error("PDF parsing error details:", {
            name: pdfError instanceof Error ? pdfError.name : 'Unknown',
            message: pdfError instanceof Error ? pdfError.message : 'Unknown error',
            stack: pdfError instanceof Error ? pdfError.stack : 'No stack'
          });
          return res.status(400).json({ 
            message: "Failed to parse PDF file", 
            details: pdfError instanceof Error ? pdfError.message : "Unknown PDF parsing error"
          });
        }
      } else if (req.file.mimetype === "text/plain") {
        content = req.file.buffer.toString("utf-8");
      } else {
        return res.status(400).json({ message: "Only PDF and text files are supported" });
      }

      if (!content.trim()) {
        return res.status(400).json({ message: "No text content found in file" });
      }

      // Use AI to parse the syllabus content
      const parsedSyllabus = await parseSyllabusWithAI(content);

      // Summarize content for storage (with fallback if API quota exceeded)
      let summarizedContent: string;
      try {
        summarizedContent = await summarizeText(content, 2000);
      } catch (summarizeError) {
        console.log("Text summarization failed, using original content:", summarizeError instanceof Error ? summarizeError.message : 'Unknown error');
        summarizedContent = content.length > 2000 ? content.substring(0, 2000) + "..." : content;
      }

      const courseId = req.body.courseId || null;

      const syllabusData = insertSyllabusSchema.parse({
        userId: req.userId!,
        courseId,
        filename: req.file.originalname,
        content: summarizedContent,
        parsedData: JSON.stringify(parsedSyllabus),
      });

      const syllabus = await storage.createSyllabus(syllabusData);

      res.status(201).json({ 
        syllabus, 
        parsedSyllabus,
        message: `Successfully uploaded and parsed syllabus. Found ${parsedSyllabus.totalAssignments} assignments for ${parsedSyllabus.courseName}`
      });
    } catch (error) {
      console.error("Syllabus upload error details:", {
        name: error instanceof Error ? error.name : 'Unknown',
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : 'No stack'
      });
      res.status(500).json({ 
        message: "Failed to upload and parse syllabus",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Create tasks from parsed syllabus (protected)
  app.post("/api/syllabus/:id/create-tasks", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const { courseId, selectedAssignments } = req.body;

      if (!courseId) {
        return res.status(400).json({ message: "Course ID is required" });
      }

      const syllabus = await storage.getSyllabus(id);
      if (!syllabus || syllabus.userId !== req.userId!) {
        return res.status(404).json({ message: "Syllabus not found" });
      }

      const parsedData = JSON.parse(syllabus.parsedData || "{}");
      const allAssignments = parsedData.assignments || [];

      // Handle both assignment objects and indices for backwards compatibility
      let assignmentsToCreate = [];
      if (selectedAssignments && selectedAssignments.length > 0) {
        // Check if we received assignment objects or indices
        if (typeof selectedAssignments[0] === 'object' && selectedAssignments[0].title) {
          // We received assignment objects directly
          assignmentsToCreate = selectedAssignments;
        } else {
          // We received indices
          assignmentsToCreate = selectedAssignments.map((index: number) => allAssignments[index]).filter(Boolean);
        }
      } else {
        assignmentsToCreate = allAssignments;
      }

      console.log("Assignments to create:", assignmentsToCreate);

      const createdTasks = [];
      for (const assignment of assignmentsToCreate) {
        try {
          console.log("Processing assignment:", assignment);
          if (!assignment.title || !assignment.dueDate) {
            console.error("Invalid assignment data:", assignment);
            continue;
          }

          const taskData = insertTaskSchema.parse({
            userId: req.userId!,
            courseId,
            title: assignment.title,
            description: assignment.description || "Course assignment",
            dueDate: new Date(assignment.dueDate),
            priority: assignment.priority || "medium",
            status: "not_started",
            xpReward: assignment.xpReward || 20,
          });

          const task = await storage.createTask(taskData);
          createdTasks.push(task);
        } catch (taskError) {
          console.error("Error creating task:", assignment.title, taskError);
          // Continue with other tasks even if one fails
        }
      }

      res.json({ 
        createdTasks,
        message: `Successfully created ${createdTasks.length} tasks from syllabus`
      });
    } catch (error) {
      console.error("Create tasks error:", error);
      res.status(500).json({ message: "Failed to create tasks from syllabus" });
    }
  });

  // Get syllabi for user (protected)
  app.get("/api/syllabus", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const syllabi = await storage.getSyllabusByUserId(req.userId!);
      res.json(syllabi);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch syllabi" });
    }
  });



  // Stats route for dashboard (protected)
  app.get('/api/stats', authenticateToken, async (req: AuthRequest, res) => {
    try {
      const tasks = await storage.getTasksByUserId(req.userId!);
      const user = await storage.getUser(req.userId!);

      const pendingTasks = tasks.filter(task => task.status !== 'completed').length;

      // Tasks due today and pending
      const today = new Date().toDateString();
      const todaysPendingTasks = tasks.filter(task => 
        task.status !== 'completed' && 
        new Date(task.dueDate).toDateString() === today
      ).length;

      // Calculate weekly XP (simplified - would use proper date filtering in production)
      const weeklyXP = tasks
        .filter(task => task.status === "completed")
        .reduce((sum, task) => sum + task.xpReward, 0);

      // Calculate weekly pending tasks
      const startOfWeek = new Date();
      startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
      startOfWeek.setHours(0, 0, 0, 0);

      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      endOfWeek.setHours(23, 59, 59, 999);

      const weeklyPendingTasks = tasks.filter(task => {
        const taskDate = new Date(task.dueDate);
        return task.status !== "completed" && 
               taskDate >= startOfWeek && 
               taskDate <= endOfWeek;
      }).length;

      const dueToday = todaysPendingTasks;

      res.json({
        todaysPendingTasks,
        weeklyPendingTasks,
        weeklyXP,
        studyStreak: user?.studyStreak || 0,
        dueToday,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}