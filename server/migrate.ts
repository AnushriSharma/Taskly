
import { db } from "./db";
import { sql } from "drizzle-orm";

async function migrate() {
  try {
    console.log("Running migration to add course_count column...");
    
    // Add the course_count column to the users table
    await db.execute(sql`
      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS course_count INTEGER
    `);
    
    console.log("Migration completed successfully!");
  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  }
  
  process.exit(0);
}

migrate();
