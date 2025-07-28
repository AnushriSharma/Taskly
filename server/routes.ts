import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertTaskSchema, insertCourseSchema, insertSyllabusSchema } from "@shared/schema";
import multer from "multer";

// Configure multer for file uploads
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Current user (simplified for MVP - in production would use proper auth)
  const CURRENT_USER_ID = "user-1";

  // User routes
  app.get("/api/user", async (req, res) => {
    try {
      const user = await storage.getUser(CURRENT_USER_ID);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json(user);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.patch("/api/user/xp", async (req, res) => {
    try {
      const { xp } = req.body;
      if (typeof xp !== "number") {
        return res.status(400).json({ message: "XP must be a number" });
      }

      const user = await storage.getUser(CURRENT_USER_ID);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const newXp = user.xp + xp;
      const newLevel = Math.floor(newXp / 1000) + 1; // Level up every 1000 XP

      const updatedUser = await storage.updateUser(CURRENT_USER_ID, {
        xp: newXp,
        level: newLevel,
      });

      res.json(updatedUser);
    } catch (error) {
      res.status(500).json({ message: "Failed to update user XP" });
    }
  });

  // Course routes
  app.get("/api/courses", async (req, res) => {
    try {
      const courses = await storage.getCoursesByUserId(CURRENT_USER_ID);
      res.json(courses);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch courses" });
    }
  });

  app.post("/api/courses", async (req, res) => {
    try {
      const courseData = insertCourseSchema.parse({
        ...req.body,
        userId: CURRENT_USER_ID,
      });
      const course = await storage.createCourse(courseData);
      res.status(201).json(course);
    } catch (error) {
      res.status(400).json({ message: "Invalid course data" });
    }
  });

  // Task routes
  app.get("/api/tasks", async (req, res) => {
    try {
      const tasks = await storage.getTasksByUserId(CURRENT_USER_ID);
      res.json(tasks);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  app.post("/api/tasks", async (req, res) => {
    try {
      const taskData = insertTaskSchema.parse({
        ...req.body,
        userId: CURRENT_USER_ID,
        dueDate: new Date(req.body.dueDate),
      });
      const task = await storage.createTask(taskData);
      res.status(201).json(task);
    } catch (error) {
      res.status(400).json({ message: "Invalid task data" });
    }
  });

  app.patch("/api/tasks/:id", async (req, res) => {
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
        const user = await storage.getUser(CURRENT_USER_ID);
        if (user) {
          const newXp = user.xp + task.xpReward;
          const newLevel = Math.floor(newXp / 1000) + 1;
          await storage.updateUser(CURRENT_USER_ID, {
            xp: newXp,
            level: newLevel,
          });
        }
      }

      res.json(task);
    } catch (error) {
      res.status(400).json({ message: "Failed to update task" });
    }
  });

  app.delete("/api/tasks/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const success = await storage.deleteTask(id);
      if (!success) {
        return res.status(404).json({ message: "Task not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete task" });
    }
  });

  // Achievement routes
  app.get("/api/achievements", async (req, res) => {
    try {
      const achievements = await storage.getAchievementsByUserId(CURRENT_USER_ID);
      res.json(achievements);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch achievements" });
    }
  });

  // Syllabus upload route
  app.post("/api/syllabus/upload", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const content = req.file.buffer.toString("utf-8");
      const courseId = req.body.courseId || null;

      // Basic text parsing - extract potential assignment keywords
      const assignmentKeywords = [
        "assignment", "homework", "project", "quiz", "exam", "test", 
        "paper", "essay", "report", "presentation", "lab", "midterm", "final"
      ];
      
      const lines = content.split("\n");
      const parsedAssignments = [];
      
      for (const line of lines) {
        const lowerLine = line.toLowerCase();
        if (assignmentKeywords.some(keyword => lowerLine.includes(keyword))) {
          // Try to extract dates (basic regex for common date formats)
          const dateMatches = line.match(/\b(\d{1,2}\/\d{1,2}\/\d{4}|\d{1,2}-\d{1,2}-\d{4}|due\s+\w+\s+\d{1,2})/i);
          parsedAssignments.push({
            title: line.trim(),
            detectedDate: dateMatches ? dateMatches[0] : null,
          });
        }
      }

      const syllabusData = insertSyllabusSchema.parse({
        userId: CURRENT_USER_ID,
        courseId,
        filename: req.file.originalname,
        content,
        parsedData: JSON.stringify(parsedAssignments),
      });

      const syllabus = await storage.createSyllabus(syllabusData);
      res.status(201).json({ 
        syllabus, 
        parsedAssignments,
        message: `Successfully uploaded and parsed ${parsedAssignments.length} potential assignments`
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to upload syllabus" });
    }
  });

  // Stats route for dashboard
  app.get("/api/stats", async (req, res) => {
    try {
      const tasks = await storage.getTasksByUserId(CURRENT_USER_ID);
      const user = await storage.getUser(CURRENT_USER_ID);
      
      const completedTasks = tasks.filter(task => task.status === "completed").length;
      const pendingTasks = tasks.filter(task => task.status !== "completed").length;
      
      // Calculate weekly XP (simplified - would use proper date filtering in production)
      const weeklyXP = tasks
        .filter(task => task.status === "completed")
        .reduce((sum, task) => sum + task.xpReward, 0);

      const dueToday = tasks.filter(task => {
        const today = new Date();
        const dueDate = new Date(task.dueDate);
        return dueDate.toDateString() === today.toDateString() && task.status !== "completed";
      }).length;

      res.json({
        completedTasks,
        pendingTasks,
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
