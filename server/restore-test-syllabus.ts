
import { storage } from "./storage";
import { insertTaskSchema, insertCourseSchema, insertSyllabusSchema } from "@shared/schema";
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function restoreTestSyllabus() {
  try {
    console.log("Restoring test syllabus...");

    // Read the test syllabus content - file is in root directory
    const syllabusPath = path.join(__dirname, '..', 'test_syllabus.txt');
    const syllabusContent = fs.readFileSync(syllabusPath, 'utf-8');

    // You'll need to replace this with an actual user ID from your database
    // For now, let's try to get the first user or use a demo user
    const users = await storage.getAllUsers(); // You may need to implement this method
    if (!users || users.length === 0) {
      console.error("No users found. Please create a user first.");
      return;
    }

    const userId = users[0].id;
    console.log("Using user ID:", userId);

    // Create syllabus record
    const syllabusId = crypto.randomUUID();
    const syllabus = {
      id: syllabusId,
      userId: userId,
      filename: "test_syllabus.txt",
      content: syllabusContent,
      uploadDate: new Date(),
      assignmentCount: 8, // Based on the assignments in the test syllabus
      parsedData: JSON.stringify({
        assignments: [
          {
            title: "Planning Memo",
            description: "Team Charter development and Project planning document",
            dueDate: "2025-05-20",
            type: "assignment",
            priority: "medium",
            xpReward: 30
          },
          {
            title: "Group Presentation",
            description: "5-10 minute video presentation analyzing assigned research papers",
            dueDate: "2025-06-10",
            type: "project",
            priority: "high",
            xpReward: 50
          },
          {
            title: "Feedback on other presentations",
            description: "Written feedback on peer presentations with critical analysis",
            dueDate: "2025-06-12",
            type: "assignment",
            priority: "medium",
            xpReward: 25
          },
          {
            title: "Midterm Exam",
            description: "In-class examination covering first half of course material",
            dueDate: "2025-06-03",
            type: "exam",
            priority: "high",
            xpReward: 60
          },
          {
            title: "Final Exam",
            description: "Comprehensive examination covering all course material",
            dueDate: "2025-06-19",
            type: "exam",
            priority: "high",
            xpReward: 70
          },
          {
            title: "Weekly Discussion Posts",
            description: "Weekly discussion posts due every Friday",
            dueDate: "2025-05-16",
            type: "assignment",
            priority: "low",
            xpReward: 15
          },
          {
            title: "HR Case Study Analysis",
            description: "Analysis of human resources case study",
            dueDate: "2025-05-30",
            type: "assignment",
            priority: "medium",
            xpReward: 35
          },
          {
            title: "Class Participation",
            description: "Ongoing participation in class discussions throughout course",
            dueDate: "2025-06-19",
            type: "assignment",
            priority: "low",
            xpReward: 20
          }
        ]
      })
    };

    await storage.createSyllabus(syllabus);
    console.log("Created syllabus:", syllabusId);

    // Create course
    const courseId = crypto.randomUUID();
    const courseData = insertCourseSchema.parse({
      userId: userId,
      syllabusId: syllabusId,
      name: "Managing the Employment Relationship",
      code: "COMM 203",
      color: "#8B5CF6",
      totalAssignments: 8,
      completedAssignments: 0
    });

    const createdCourse = await storage.createCourse(courseData);
    console.log("Created course:", createdCourse.id);

    // Create tasks from assignments
    const assignments = JSON.parse(syllabus.parsedData).assignments;
    const tasksToCreate = assignments.map((assignment: any) => {
      return insertTaskSchema.parse({
        userId: userId,
        courseId: createdCourse.id,
        syllabusId: syllabusId,
        title: assignment.title,
        description: assignment.description,
        dueDate: new Date(assignment.dueDate),
        priority: assignment.priority,
        status: "not_started",
        taskType: assignment.type,
        source: "syllabus",
        xpReward: assignment.xpReward,
      });
    });

    // Create all tasks
    for (const taskData of tasksToCreate) {
      await storage.createTask(taskData);
    }

    console.log(`Successfully restored test syllabus with ${tasksToCreate.length} assignments`);
    console.log("Course: COMM 203 - Managing the Employment Relationship");
    console.log("Assignments created:");
    tasksToCreate.forEach((task, index) => {
      console.log(`${index + 1}. ${task.title} - Due: ${task.dueDate.toISOString().split('T')[0]}`);
    });

  } catch (error) {
    console.error("Error restoring test syllabus:", error);
  }
}

// Run the restoration
restoreTestSyllabus().catch(console.error);
