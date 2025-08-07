
import { db } from "./db";
import { sql } from "drizzle-orm";

async function cleanupOrphanedTasks() {
  try {
    console.log("Cleaning up orphaned tasks from deleted syllabi...");
    
    // Find tasks that might be from COMM 203 or other syllabi that no longer exist
    // This is a rough cleanup - we'll look for tasks with certain keywords that suggest they came from syllabi
    const syllabusKeywords = [
      'individual essay assignment',
      'group project presentation', 
      'midterm exam',
      'case study analysis',
      'final exam',
      'assignment 1:',
      'assignment 2:',
      'assignment 3:',
      'comm 203'
    ];
    
    // Delete tasks that appear to be from syllabi but have no syllabusId
    for (const keyword of syllabusKeywords) {
      const result = await db.execute(sql`
        DELETE FROM tasks 
        WHERE syllabus_id IS NULL 
        AND (LOWER(title) LIKE ${`%${keyword.toLowerCase()}%`} 
             OR LOWER(description) LIKE ${`%${keyword.toLowerCase()}%`})
      `);
      
      if (result.rowCount && result.rowCount > 0) {
        console.log(`Deleted ${result.rowCount} orphaned tasks matching keyword: ${keyword}`);
      }
    }
    
    console.log("Cleanup completed successfully!");
  } catch (error) {
    console.error("Cleanup failed:", error);
    throw error;
  }
}

// Run the cleanup
cleanupOrphanedTasks().catch(console.error);
