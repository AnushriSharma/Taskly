
import { db } from "./db";
import { sql } from "drizzle-orm";

async function addSyllabusIdColumn() {
  try {
    console.log("Adding syllabusId column to tasks table...");
    
    // Add the syllabusId column to the tasks table
    await db.execute(sql`
      ALTER TABLE tasks 
      ADD COLUMN IF NOT EXISTS syllabus_id VARCHAR REFERENCES syllabi(id)
    `);
    
    console.log("Migration completed successfully!");
  } catch (error) {
    console.error("Migration failed:", error);
    throw error;
  }
}

// Run the migration
addSyllabusIdColumn().catch(console.error);
