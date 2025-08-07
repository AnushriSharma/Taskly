import {
  type User,
  type InsertUser,
  type Course,
  type InsertCourse,
  type Task,
  type InsertTask,
  type Achievement,
  type InsertAchievement,
  type Syllabus,
  type InsertSyllabus,
  type Notification,
  type InsertNotification,
  users,
  courses,
  tasks,
  achievements,
  syllabi,
  notifications
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, gte, lte } from "drizzle-orm";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";

export interface IStorage {
  // User methods
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User | undefined>;

  // Course methods
  getCoursesByUserId(userId: string): Promise<Course[]>;
  getCourse(id: string): Promise<Course | undefined>;
  createCourse(course: InsertCourse): Promise<Course>;
  updateCourse(id: string, updates: Partial<Course>): Promise<Course | undefined>;
  deleteCourse(id: string): Promise<boolean>;

  // Task methods
  getTasksByUserId(userId: string): Promise<Task[]>;
  getTasksByCourseId(courseId: string): Promise<Task[]>;
  getTask(id: string): Promise<Task | undefined>;
  createTask(task: InsertTask): Promise<Task>;
  updateTask(id: string, updates: Partial<Task>): Promise<Task | undefined>;
  deleteTask(id: string): Promise<boolean>;
  getSubtasks(parentTaskId: string): Promise<Task[]>;

  // Achievement methods
  getAchievementsByUserId(userId: string): Promise<Achievement[]>;
  createAchievement(achievement: InsertAchievement): Promise<Achievement>;

  // Syllabus methods
  getSyllabusByUserId(userId: string): Promise<Syllabus[]>;
  createSyllabus(syllabus: InsertSyllabus): Promise<Syllabus>;
  getSyllabus(id: string): Promise<Syllabus | undefined>;
  deleteSyllabus(id: string): Promise<boolean>;

  // Notification methods
  getNotificationsByUserId(userId: string): Promise<Notification[]>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationAsRead(id: string): Promise<Notification | undefined>;
  getAllTasks(): Promise<Task[]>;
  getAllUsers(): Promise<User[]>;
  deleteTasksBySyllabusId(syllabusId: string): Promise<number>;
  deleteCoursesBySyllabusId(syllabusId: string): Promise<number>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User> = new Map();
  private courses: Map<string, Course> = new Map();
  private tasks: Map<string, Task> = new Map();
  private achievements: Map<string, Achievement> = new Map();
  private syllabi: Map<string, Syllabus> = new Map();
  private notifications: Map<string, Notification> = new Map();

  // Notification methods


  async getAllTasks(): Promise<Task[]> {
    return Array.from(this.tasks.values());
  }

  constructor() {
    // Seed demo data
    this.seedDemoData();

    // Create sample courses
    const courses: Course[] = [
      {
        id: "course-1",
        userId: "user-1",
        name: "Computer Science 301",
        code: "CS 301",
        color: "#6366F1",
        totalAssignments: 10,
        completedAssignments: 8,
        createdAt: new Date(),
      },
      {
        id: "course-2",
        userId: "user-1",
        name: "Mathematics 205",
        code: "MATH 205",
        color: "#10B981",
        totalAssignments: 18,
        completedAssignments: 13,
        createdAt: new Date(),
      },
      {
        id: "course-3",
        userId: "user-1",
        name: "Psychology 101",
        code: "PSY 101",
        color: "#8B5CF6",
        totalAssignments: 16,
        completedAssignments: 15,
        createdAt: new Date(),
      },
    ];

    courses.forEach(course => this.courses.set(course.id, course));
  }

  private async seedDemoData() {
    // Create demo user with hashed password
    const hashedPassword = await bcrypt.hash("password123", 10);
    const defaultUser: User = {
      id: "user-1",
      username: "alex.chen",
      email: "alex.chen@university.edu",
      password: hashedPassword,
      name: "Alex Chen",
      major: "Computer Science",
      courseCount: 4,
      level: 7,
      xp: 2340,
      studyStreak: 7,
      darkMode: false,
      createdAt: new Date(),
    };
    this.users.set(defaultUser.id, defaultUser);

    // Create sample tasks
    const tasks: Task[] = [
      // Parent task
      {
        id: "psych-research-paper",
        userId: "user-1",
        courseId: "course-3",
        parentTaskId: null,
        title: "Psych Research Paper",
        description: "Complete psychology research paper on cognitive behavioral therapy",
        dueDate: new Date("2025-02-28T23:59:00"),
        priority: "high",
        status: "not_started",
        xpReward: 100,
        createdAt: new Date(),
        completedAt: null,
      },
      {
        id: "task-1",
        userId: "user-1",
        courseId: "course-1",
        parentTaskId: null,
        title: "Final Project Report - CS 301",
        description: "Complete the final project report for Computer Science 301",
        dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow
        priority: "high",
        status: "in_progress",
        xpReward: 50,
        createdAt: new Date(),
        completedAt: null,
      },
      {
        id: "task-2",
        userId: "user-1",
        courseId: "course-2",
        parentTaskId: null,
        title: "Math 205 Problem Set #8",
        description: "Complete problem set 8 for Mathematics 205",
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
        priority: "medium",
        status: "not_started",
        xpReward: 30,
        createdAt: new Date(),
        completedAt: null,
      },
      {
        id: "task-3",
        userId: "user-1",
        courseId: "course-3",
        parentTaskId: null,
        title: "Read Chapter 12 - Psychology",
        description: "Read and take notes on Chapter 12",
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 1 week from now
        priority: "low",
        status: "not_started",
        xpReward: 15,
        createdAt: new Date(),
        completedAt: null,
      },
      {
        id: "task-4",
        userId: "user-1",
        courseId: "course-1",
        parentTaskId: null,
        title: "Submit Lab Report - Chemistry",
        description: "Submit the chemistry lab report",
        dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000), // Yesterday
        priority: "medium",
        status: "completed",
        xpReward: 25,
        createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        completedAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      },
      {
        id: "task-5",
        userId: "user-1",
        courseId: "course-2",
        parentTaskId: null,
        title: "Individual Essay Assignment",
        description: "Write a 2000-word essay analyzing employment relationship theories",
        dueDate: new Date("2025-02-15T23:59:00"),
        priority: "high",
        status: "not_started",
        xpReward: 40,
        createdAt: new Date(),
        completedAt: null,
      },
      {
        id: "task-6",
        userId: "user-1",
        courseId: "course-2",
        parentTaskId: null,
        title: "Group Project Presentation",
        description: "Team presentation on workplace conflict resolution strategies",
        dueDate: new Date("2025-03-15T23:59:00"),
        priority: "high",
        status: "not_started",
        xpReward: 50,
        createdAt: new Date(),
        completedAt: null,
      },
      {
        id: "task-7",
        userId: "user-1",
        courseId: "course-2",
        parentTaskId: null,
        title: "Midterm Exam",
        description: "In-class examination covering weeks 1-6 material",
        dueDate: new Date("2025-03-01T14:00:00"),
        priority: "high",
        status: "not_started",
        xpReward: 60,
        createdAt: new Date(),
        completedAt: null,
      },
      {
        id: "task-8",
        userId: "user-1",
        courseId: "course-2",
        parentTaskId: null,
        title: "Case Study Analysis",
        description: "Analyze a real-world employment dispute case",
        dueDate: new Date("2025-04-10T23:59:00"),
        priority: "medium",
        status: "not_started",
        xpReward: 35,
        createdAt: new Date(),
        completedAt: null,
      },
      {
        id: "task-9",
        userId: "user-1",
        courseId: "course-2",
        parentTaskId: null,
        title: "Final Exam",
        description: "Comprehensive final examination covering all course material",
        dueDate: new Date("2025-04-25T14:00:00"),
        priority: "high",
        status: "not_started",
        xpReward: 75,
        createdAt: new Date(),
        completedAt: null,
      },
      // Subtasks for Psych Research Paper
      {
        id: "draft-1",
        userId: "user-1",
        courseId: "course-3",
        parentTaskId: "psych-research-paper",
        title: "draft 1",
        description: "Write first draft of research paper",
        dueDate: new Date("2025-02-10T23:59:00"),
        priority: "medium",
        status: "not_started",
        xpReward: 25,
        createdAt: new Date(),
        completedAt: null,
      },
      {
        id: "draft-2",
        userId: "user-1",
        courseId: "course-3",
        parentTaskId: "psych-research-paper",
        title: "draft 2",
        description: "Revise and improve second draft",
        dueDate: new Date("2025-02-20T23:59:00"),
        priority: "medium",
        status: "not_started",
        xpReward: 25,
        createdAt: new Date(),
        completedAt: null,
      },
    ];

    tasks.forEach(task => this.tasks.set(task.id, task));

    // Create sample achievements
    const achievements: Achievement[] = [
      {
        id: "achievement-1",
        userId: "user-1",
        type: "week_warrior",
        title: "Week Warrior",
        description: "Completed 5 tasks this week",
        icon: "fas fa-trophy",
        xpAwarded: 100,
        unlockedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      },
      {
        id: "achievement-2",
        userId: "user-1",
        type: "streak_master",
        title: "Streak Master",
        description: "7-day study streak",
        icon: "fas fa-fire",
        xpAwarded: 75,
        unlockedAt: new Date(),
      },
    ];

    achievements.forEach(achievement => this.achievements.set(achievement.id, achievement));

    // Create sample notifications
    const notifications: Notification[] = [
      {
        id: "1",
        userId: "user-1",
        taskId: "psych-research-paper",
        title: "Task Due Soon",
        message: "Your assignment 'Research Paper' is due in 2 hours",
        type: "warning",
        read: false,
        createdAt: new Date("2025-08-05T20:39:15.273Z"),
      },
      {
        id: "2",
        userId: "user-1",
        taskId: null,
        title: "Study Streak",
        message: "Congratulations! You've maintained a 7-day study streak",
        type: "success",
        read: false,
        createdAt: new Date("2025-08-05T19:09:15.273Z"),
      },
      {
        id: "3",
        userId: "user-1",
        taskId: null,
        title: "New Course Added",
        message: "Your syllabus for CS 101 has been successfully processed",
        type: "info",
        read: true,
        createdAt: new Date("2025-08-04T21:09:15.273Z"),
      },
    ];

    notifications.forEach(notification => this.notifications.set(notification.id, notification));
  }

  // User methods
  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.username === username);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.email === email);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = {
      ...insertUser,
      major: insertUser.major || null,
      courseCount: insertUser.courseCount || null,
      id,
      level: 1,
      xp: 0,
      studyStreak: 0,
      darkMode: false,
      createdAt: new Date()
    };
    this.users.set(id, user);
    return user;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;
    const updatedUser = { ...user, ...updates };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  // Course methods
  async getCoursesByUserId(userId: string): Promise<Course[]> {
    return Array.from(this.courses.values()).filter(course => course.userId === userId);
  }

  async getCourse(id: string): Promise<Course | undefined> {
    return this.courses.get(id);
  }

  async createCourse(insertCourse: InsertCourse): Promise<Course> {
    const id = randomUUID();
    const course: Course = {
      ...insertCourse,
      color: insertCourse.color || "#6366F1",
      totalAssignments: insertCourse.totalAssignments || 0,
      completedAssignments: insertCourse.completedAssignments || 0,
      id,
      createdAt: new Date()
    };
    this.courses.set(id, course);
    return course;
  }

  async updateCourse(id: string, updates: Partial<Course>): Promise<Course | undefined> {
    const course = this.courses.get(id);
    if (!course) return undefined;
    const updatedCourse = { ...course, ...updates };
    this.courses.set(id, updatedCourse);
    return updatedCourse;
  }

  async deleteCourse(id: string): Promise<boolean> {
    return this.courses.delete(id);
  }

  // Task methods
  async getTasksByUserId(userId: string): Promise<Task[]> {
    return Array.from(this.tasks.values()).filter(task => task.userId === userId);
  }

  async getTasksByCourseId(courseId: string): Promise<Task[]> {
    return Array.from(this.tasks.values()).filter(task => task.courseId === courseId);
  }

  async getTask(id: string): Promise<Task | undefined> {
    return this.tasks.get(id);
  }

  async createTask(insertTask: InsertTask): Promise<Task> {
    try {
      // Validate required fields
      if (!insertTask.title || !insertTask.dueDate || !insertTask.userId) {
        console.error("Storage createTask failed: Missing required fields", insertTask);
        throw new Error("Missing required fields: title, dueDate, and userId are required");
      }

      const id = randomUUID();
      const task: Task = {
        ...insertTask,
        courseId: insertTask.courseId || null,
        parentTaskId: insertTask.parentTaskId || null,
        description: insertTask.description || null,
        priority: insertTask.priority || "medium",
        status: insertTask.status || "not_started",
        xpReward: insertTask.xpReward || 15,
        id,
        createdAt: new Date(),
        completedAt: null,
      };

      console.log("Storing task in memory:", { id, title: task.title });
      this.tasks.set(id, task);

      // Verify the task was stored
      const storedTask = this.tasks.get(id);
      if (!storedTask) {
        console.error("Storage createTask failed: Task not found after insert", { id });
        throw new Error("Failed to store task");
      }

      console.log("Task stored successfully:", { id, title: storedTask.title });
      return task;
    } catch (error) {
      console.error("Storage createTask error:", error);
      throw error;
    }
  }

  async updateTask(id: string, updates: Partial<Task>): Promise<Task | undefined> {
    const task = this.tasks.get(id);
    if (!task) return undefined;

    const updatedTask = { ...task, ...updates };

    // Set completedAt if status is changing to completed
    if (updates.status === "completed" && task.status !== "completed") {
      updatedTask.completedAt = new Date();
    }

    this.tasks.set(id, updatedTask);
    return updatedTask;
  }

  async deleteTask(id: string): Promise<boolean> {
    // Delete related notifications first
    const relatedNotifications = Array.from(this.notifications.values())
      .filter(notification => notification.taskId === id);
    relatedNotifications.forEach(notification => 
      this.notifications.delete(notification.id)
    );
    
    // Then delete the task
    return this.tasks.delete(id);
  }

  async getSubtasks(parentTaskId: string): Promise<Task[]> {
    return Array.from(this.tasks.values()).filter(task => task.parentTaskId === parentTaskId);
  }

  // Achievement methods
  async getAchievementsByUserId(userId: string): Promise<Achievement[]> {
    return Array.from(this.achievements.values()).filter(achievement => achievement.userId === userId);
  }

  async createAchievement(insertAchievement: InsertAchievement): Promise<Achievement> {
    const id = randomUUID();
    const achievement: Achievement = {
      ...insertAchievement,
      icon: insertAchievement.icon || "fas fa-trophy",
      xpAwarded: insertAchievement.xpAwarded || 0,
      id,
      unlockedAt: new Date()
    };
    this.achievements.set(id, achievement);
    return achievement;
  }

  // Syllabus methods
  async getSyllabusByUserId(userId: string): Promise<Syllabus[]> {
    return Array.from(this.syllabi.values()).filter(syllabus => syllabus.userId === userId);
  }

  async createSyllabus(insertSyllabus: InsertSyllabus): Promise<Syllabus> {
    const id = randomUUID();
    const syllabus: Syllabus = {
      ...insertSyllabus,
      courseId: insertSyllabus.courseId || null,
      parsedData: insertSyllabus.parsedData || null,
      id,
      uploadedAt: new Date()
    };
    this.syllabi.set(id, syllabus);
    return syllabus;
  }

  async getSyllabus(id: string): Promise<Syllabus | undefined> {
    return this.syllabi.get(id);
  }

  async deleteSyllabus(id: string): Promise<boolean> {
    return this.syllabi.delete(id);
  }

  async deleteTasksBySyllabusId(syllabusId: string): Promise<number> {
    const tasksToDelete = Array.from(this.tasks.values()).filter(task => task.syllabusId === syllabusId);
    tasksToDelete.forEach(task => this.tasks.delete(task.id));
    return tasksToDelete.length;
  }

  async deleteCoursesBySyllabusId(syllabusId: string): Promise<number> {
    const coursesToDelete = Array.from(this.courses.values()).filter(course => course.syllabusId === syllabusId);
    coursesToDelete.forEach(course => this.courses.delete(course.id));
    return coursesToDelete.length;
  }

  // Notification methods
  async getNotificationsByUserId(userId: string): Promise<Notification[]> {
    return Array.from(this.notifications.values()).filter(notification => notification.userId === userId);
  }

  async createNotification(insertNotification: InsertNotification): Promise<Notification> {
    const id = randomUUID();
    const notification: Notification = {
      ...insertNotification,
      taskId: insertNotification.taskId || null,
      type: insertNotification.type || "info",
      read: insertNotification.read || false,
      id,
      createdAt: new Date()
    };
    this.notifications.set(id, notification);
    return notification;
  }

  async markNotificationAsRead(id: string): Promise<Notification | undefined> {
    const notification = this.notifications.get(id);
    if (!notification) return undefined;
    const updatedNotification = { ...notification, read: true };
    this.notifications.set(id, updatedNotification);
    return updatedNotification;
  }

  // Get all users (for notification service)
  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, id))
      .returning();
    return user || undefined;
  }

  // Course methods
  async getCoursesByUserId(userId: string): Promise<Course[]> {
    return await db.select().from(courses).where(eq(courses.userId, userId));
  }

  async getCourse(id: string): Promise<Course | undefined> {
    const [course] = await db.select().from(courses).where(eq(courses.id, id));
    return course || undefined;
  }

  async createCourse(insertCourse: InsertCourse): Promise<Course> {
    const [course] = await db
      .insert(courses)
      .values(insertCourse)
      .returning();
    return course;
  }

  async updateCourse(id: string, updates: Partial<Course>): Promise<Course | undefined> {
    const [course] = await db
      .update(courses)
      .set(updates)
      .where(eq(courses.id, id))
      .returning();
    return course || undefined;
  }

  async deleteCourse(id: string): Promise<boolean> {
    const result = await db.delete(courses).where(eq(courses.id, id));
    return (result.rowCount || 0) > 0;
  }

  // Task methods
  async getTasksByUserId(userId: string): Promise<Task[]> {
    return await db.select().from(tasks).where(eq(tasks.userId, userId));
  }

  async getTasksByCourseId(courseId: string): Promise<Task[]> {
    return await db.select().from(tasks).where(eq(tasks.courseId, courseId));
  }

  async getTask(id: string): Promise<Task | undefined> {
    const [task] = await db.select().from(tasks).where(eq(tasks.id, id));
    return task || undefined;
  }

  async createTask(insertTask: InsertTask): Promise<Task> {
    const [task] = await db
      .insert(tasks)
      .values(insertTask)
      .returning();
    return task;
  }

  async updateTask(id: string, updates: Partial<Task>): Promise<Task | undefined> {
    const [task] = await db
      .update(tasks)
      .set(updates)
      .where(eq(tasks.id, id))
      .returning();
    return task || undefined;
  }

  async deleteTask(id: string): Promise<boolean> {
    try {
      console.log("Attempting to delete task from database:", id);
      
      // First, delete related notifications
      await db.delete(notifications).where(eq(notifications.taskId, id));
      console.log(`Deleted related notifications for task ${id}`);

      // Then, delete the task itself
      const result = await db.delete(tasks).where(eq(tasks.id, id));
      console.log("Delete result:", result);

      // Check if any rows were affected
      const wasDeleted = (result.rowCount || 0) > 0;
      console.log("Task deletion successful:", wasDeleted);
      return wasDeleted;
    } catch (error) {
      console.error("Database delete error:", error);
      return false;
    }
  }

  async getSubtasks(parentTaskId: string): Promise<Task[]> {
    return await db.select().from(tasks).where(eq(tasks.parentTaskId, parentTaskId));
  }

  // Achievement methods
  async getAchievementsByUserId(userId: string): Promise<Achievement[]> {
    return await db.select().from(achievements).where(eq(achievements.userId, userId));
  }

  async createAchievement(insertAchievement: InsertAchievement): Promise<Achievement> {
    const [achievement] = await db
      .insert(achievements)
      .values(insertAchievement)
      .returning();
    return achievement;
  }

  // Syllabus methods
  async getSyllabusByUserId(userId: string): Promise<Syllabus[]> {
    return await db.select().from(syllabi).where(eq(syllabi.userId, userId));
  }

  async createSyllabus(insertSyllabus: InsertSyllabus): Promise<Syllabus> {
    const [syllabus] = await db
      .insert(syllabi)
      .values(insertSyllabus)
      .returning();
    return syllabus;
  }

  async getSyllabus(id: string): Promise<Syllabus | undefined> {
    const [syllabus] = await db.select().from(syllabi).where(eq(syllabi.id, id));
    return syllabus || undefined;
  }

  async deleteSyllabus(id: string): Promise<boolean> {
    try {
      const result = await db.delete(syllabi).where(eq(syllabi.id, id));
      return (result.rowCount || 0) > 0;
    } catch (error) {
      console.error("Database delete syllabus error:", error);
      return false;
    }
  }

  async deleteTasksBySyllabusId(syllabusId: string): Promise<number> {
    try {
      const result = await db.delete(tasks).where(eq(tasks.syllabusId, syllabusId));
      return result.rowCount || 0;
    } catch (error) {
      console.error("Database delete tasks by syllabus error:", error);
      return 0;
    }
  }

  async deleteCoursesBySyllabusId(syllabusId: string): Promise<number> {
    try {
      const result = await db.delete(courses).where(eq(courses.syllabusId, syllabusId));
      return result.rowCount || 0;
    } catch (error) {
      console.error("Database delete courses by syllabus error:", error);
      return 0;
    }
  }

  // Notification methods
  async getNotificationsByUserId(userId: string): Promise<Notification[]> {
    return await db.select().from(notifications).where(eq(notifications.userId, userId));
  }

  async createNotification(insertNotification: InsertNotification): Promise<Notification> {
    const [notification] = await db
      .insert(notifications)
      .values(insertNotification)
      .returning();
    return notification;
  }

  async markNotificationAsRead(id: string): Promise<Notification | undefined> {
    const [notification] = await db
      .update(notifications)
      .set({ read: true })
      .where(eq(notifications.id, id))
      .returning();
    return notification || undefined;
  }

  async getAllTasks(): Promise<Task[]> {
    return await db.select().from(tasks);
  }

  // Get all users (for notification service)
  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

}

export const storage = new DatabaseStorage();