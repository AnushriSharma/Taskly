
import { db } from "./db";
import { sql } from "drizzle-orm";

async function cleanupOrphanedCourses() {
  try {
    console.log("Cleaning up courses not associated with any existing syllabus...");
    
    // Find and delete courses that don't have a corresponding syllabus
    // This will keep manually created courses (those without syllabus_id)
    // but remove courses that were created from deleted syllabi
    const result = await db.execute(sql`
      DELETE FROM courses 
      WHERE syllabus_id IS NOT NULL 
      AND syllabus_id NOT IN (SELECT id FROM syllabi)
    `);
    
    if (result.rowCount && result.rowCount > 0) {
      console.log(`Deleted ${result.rowCount} orphaned courses`);
    } else {
      console.log("No orphaned courses found");
    }
    
    console.log("Cleanup completed successfully!");
  } catch (error) {
    console.error("Cleanup failed:", error);
    throw error;
  }
}

// Run the cleanup
cleanupOrphanedCourses().catch(console.error);
