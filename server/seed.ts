import { db } from "./db";
import { users, courses, tasks } from "@shared/schema";
import bcrypt from "bcryptjs";

async function seedDatabase() {
  console.log("Seeding database...");

  try {
    // Create demo user with hashed password
    const hashedPassword = await bcrypt.hash("password123", 10);
    
    const [user] = await db.insert(users).values({
      username: "alex.chen",
      email: "alex.chen@university.edu", 
      password: hashedPassword,
      name: "Alex Chen",
      major: "Computer Science",
      level: 7,
      xp: 2340,
      studyStreak: 7,
      darkMode: false,
    }).returning();

    console.log("Created demo user:", user.id);

    // Create sample courses
    const courseList = [
      {
        userId: user.id,
        name: "Computer Science 301",
        code: "CS 301", 
        color: "#6366F1",
        totalAssignments: 10,
        completedAssignments: 8,
      },
      {
        userId: user.id,
        name: "Mathematics 205",
        code: "MATH 205",
        color: "#10B981", 
        totalAssignments: 18,
        completedAssignments: 13,
      },
      {
        userId: user.id,
        name: "Psychology 101",
        code: "PSY 101",
        color: "#8B5CF6",
        totalAssignments: 16,
        completedAssignments: 15,
      },
    ];

    const createdCourses = await db.insert(courses).values(courseList).returning();
    console.log("Created courses:", createdCourses.length);

    // Create sample tasks
    const taskList = [
      {
        userId: user.id,
        courseId: createdCourses[0].id,
        title: "Data Structures Assignment",
        description: "Implement binary search tree with insertion and deletion operations",
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
        priority: "high" as const,
        status: "in_progress" as const,
        xpReward: 25,
      },
      {
        userId: user.id,
        courseId: createdCourses[1].id,
        title: "Calculus Problem Set 7",
        description: "Integration by parts and substitution problems",
        dueDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000), // 1 day from now
        priority: "medium" as const,
        status: "not_started" as const,
        xpReward: 20,
      },
      {
        userId: user.id,
        courseId: createdCourses[2].id,
        title: "Research Paper Draft",
        description: "First draft of research paper on cognitive psychology",
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
        priority: "high" as const,
        status: "not_started" as const,
        xpReward: 30,
      },
      {
        userId: user.id,
        courseId: createdCourses[0].id,
        title: "Algorithm Analysis Quiz",
        description: "Quiz covering Big O notation and algorithm complexity",
        dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // 2 days from now
        priority: "medium" as const,
        status: "completed" as const,
        xpReward: 15,
        completedAt: new Date(Date.now() - 1000 * 60 * 60 * 2), // completed 2 hours ago
      },
    ];

    const createdTasks = await db.insert(tasks).values(taskList).returning();
    console.log("Created tasks:", createdTasks.length);

    console.log("Database seeded successfully!");
  } catch (error) {
    console.error("Error seeding database:", error);
    process.exit(1);
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  seedDatabase().then(() => process.exit(0));
}

export { seedDatabase };