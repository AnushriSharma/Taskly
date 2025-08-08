import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { sql } from 'drizzle-orm';
import ws from "ws";

neonConfig.webSocketConstructor = ws;

async function addSourceColumn() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle({ client: pool });

  try {
    console.log('Adding source column to tasks table...');
    
    // Add the source column
    await db.execute(sql`
      ALTER TABLE tasks 
      ADD COLUMN IF NOT EXISTS source varchar(50) NOT NULL DEFAULT 'manual'
    `);
    
    console.log('✓ Source column added successfully');
    
    // Update existing tasks that have syllabusId to mark them as syllabus-sourced
    console.log('Updating existing syllabus-sourced tasks...');
    
    const result = await db.execute(sql`
      UPDATE tasks 
      SET source = 'syllabus' 
      WHERE syllabus_id IS NOT NULL
    `);
    
    console.log(`✓ Updated ${result.rowCount} tasks as syllabus-sourced`);
    
    console.log('Migration completed successfully!');
    
  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  }
}

addSourceColumn();