
import { db } from "./db";
import { sql } from "drizzle-orm";

async function addTaskTypeColumn() {
  try {
    console.log("Adding taskType column to tasks table...");
    
    // Add the taskType column with a default value
    await db.execute(sql`
      ALTER TABLE tasks 
      ADD COLUMN IF NOT EXISTS task_type VARCHAR(50) DEFAULT 'other' NOT NULL
    `);
    
    console.log("TaskType column added successfully!");
    
    // Update existing tasks based on their titles
    console.log("Updating existing tasks with appropriate task types...");
    
    // Update tests/exams/quizzes
    await db.execute(sql`
      UPDATE tasks 
      SET task_type = 'test' 
      WHERE task_type = 'other' 
      AND (LOWER(title) LIKE '%test%' OR LOWER(title) LIKE '%exam%' OR LOWER(title) LIKE '%quiz%' OR LOWER(title) LIKE '%midterm%' OR LOWER(title) LIKE '%final%')
    `);
    
    // Update projects
    await db.execute(sql`
      UPDATE tasks 
      SET task_type = 'project' 
      WHERE task_type = 'other' 
      AND LOWER(title) LIKE '%project%'
    `);
    
    // Update homework
    await db.execute(sql`
      UPDATE tasks 
      SET task_type = 'homework' 
      WHERE task_type = 'other' 
      AND (LOWER(title) LIKE '%homework%' OR LOWER(title) LIKE '%hw%')
    `);
    
    // Update assignments (broader category)
    await db.execute(sql`
      UPDATE tasks 
      SET task_type = 'assignment' 
      WHERE task_type = 'other' 
      AND (LOWER(title) LIKE '%assignment%' OR LOWER(title) LIKE '%essay%' OR LOWER(title) LIKE '%paper%')
    `);
    
    console.log("Migration completed successfully!");
  } catch (error) {
    console.error("Migration failed:", error);
    throw error;
  }
}

// Run the migration
addTaskTypeColumn().catch(console.error);
