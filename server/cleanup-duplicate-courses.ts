
import { db } from "./db";
import { sql } from "drizzle-orm";

async function cleanupDuplicateCourses() {
  try {
    console.log("Cleaning up duplicate courses...");
    
    // Find duplicate courses by name and code
    const duplicates = await db.execute(sql`
      SELECT name, code, COUNT(*) as count, 
             array_agg(id ORDER BY created_at) as ids,
             array_agg(created_at ORDER BY created_at) as dates
      FROM courses 
      GROUP BY name, code 
      HAVING COUNT(*) > 1
    `);
    
    console.log(`Found ${duplicates.rows.length} sets of duplicate courses`);
    
    for (const duplicate of duplicates.rows) {
      const ids = duplicate.ids as string[];
      const name = duplicate.name as string;
      const code = duplicate.code as string;
      
      console.log(`Processing duplicates for "${name} (${code})": ${ids.length} courses`);
      
      // Keep the oldest course (first in the array), delete the rest
      const idsToDelete = ids.slice(1);
      
      for (const idToDelete of idsToDelete) {
        console.log(`Deleting duplicate course: ${idToDelete}`);
        
        // First, update any tasks that reference this course to use the kept course
        await db.execute(sql`
          UPDATE tasks 
          SET course_id = ${ids[0]}
          WHERE course_id = ${idToDelete}
        `);
        
        // Then delete the duplicate course
        await db.execute(sql`
          DELETE FROM courses WHERE id = ${idToDelete}
        `);
      }
      
      console.log(`Kept course ${ids[0]} for "${name} (${code})", deleted ${idsToDelete.length} duplicates`);
    }
    
    console.log("Cleanup completed successfully!");
  } catch (error) {
    console.error("Cleanup failed:", error);
    throw error;
  }
}

// Run the cleanup
cleanupDuplicateCourses().catch(console.error);
