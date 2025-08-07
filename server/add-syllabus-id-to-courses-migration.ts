
import { db } from "./db";
import { sql } from "drizzle-orm";

async function addSyllabusIdToCourses() {
  try {
    console.log("Adding syllabusId column to courses table...");
    
    // Add the syllabusId column to the courses table
    await db.execute(sql`
      ALTER TABLE courses 
      ADD COLUMN IF NOT EXISTS syllabus_id VARCHAR REFERENCES syllabi(id) ON DELETE SET NULL
    `);
    
    console.log("Migration completed successfully!");
  } catch (error) {
    console.error("Migration failed:", error);
    throw error;
  }
}

// Run the migration
addSyllabusIdToCourses().catch(console.error);
