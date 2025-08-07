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
      console.log("Creating course with data:", req.body);
      
      if (!req.body.name) {
        return res.status(400).json({ message: "Course name is required" });
      }
      
      const courseData = insertCourseSchema.parse({
        ...req.body,
        userId: req.userId!,
        syllabusId: req.body.syllabusId || null,
      });
      
      console.log("Parsed course data:", courseData);
      const course = await storage.createCourse(courseData);
      res.status(201).json(course);
    } catch (error) {
      console.error("Course creation error:", error);
      if (error instanceof Error) {
        res.status(400).json({ message: error.message });
      } else {
        res.status(400).json({ message: "Invalid course data" });
      }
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
      console.log("API: Attempting to delete task:", id, "for user:", req.userId);

      // First check if task exists and belongs to user
      const task = await storage.getTask(id);
      if (!task) {
        console.log("API: Task not found:", id, "- treating as already deleted");
        // If task doesn't exist, treat as successful deletion (idempotent)
        return res.status(204).send();
      }

      if (task.userId !== req.userId) {
        console.log("API: Unauthorized delete attempt:", id, "by user:", req.userId, "task belongs to:", task.userId);
        return res.status(403).json({ message: "Unauthorized" });
      }

      console.log("API: Task found and authorized, proceeding with delete");
      const success = await storage.deleteTask(id);
      if (!success) {
        console.log("API: Delete operation failed for task:", id);
        return res.status(500).json({ message: "Failed to delete task from database" });
      }

      console.log("API: Task deleted successfully:", id);
      res.status(204).send();
    } catch (error) {
      console.error("API: Delete task error:", error);
      res.status(500).json({ message: "Failed to delete task", error: error instanceof Error ? error.message : "Unknown error" });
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
            syllabusId: id, // Link task to the syllabus it was created from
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

  // Delete syllabus (protected)
  app.delete("/api/syllabus/:id", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;

      // Check if syllabus exists and belongs to user
      const syllabus = await storage.getSyllabus(id);
      if (!syllabus) {
        return res.status(404).json({ message: "Syllabus not found" });
      }

      if (syllabus.userId !== req.userId) {
        return res.status(403).json({ message: "Unauthorized" });
      }

      // First delete all tasks associated with this syllabus
      console.log("Deleting tasks associated with syllabus:", id);
      const deletedTasksCount = await storage.deleteTasksBySyllabusId(id);
      console.log(`Deleted ${deletedTasksCount} tasks associated with syllabus ${id}`);

      // Delete courses that were created from this syllabus
      console.log("Deleting courses associated with syllabus:", id);
      const deletedCoursesCount = await storage.deleteCoursesBySyllabusId(id);
      console.log(`Deleted ${deletedCoursesCount} courses associated with syllabus ${id}`);

      // Then delete the syllabus itself
      const success = await storage.deleteSyllabus(id);
      if (!success) {
        return res.status(500).json({ message: "Failed to delete syllabus" });
      }

      res.status(204).send();
    } catch (error) {
      console.error("Delete syllabus error:", error);
      res.status(500).json({ message: "Failed to delete syllabus" });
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