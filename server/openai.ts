import OpenAI from "openai";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface ParsedAssignment {
  title: string;
  description: string;
  dueDate: string; // ISO date string
  priority: "low" | "medium" | "high";
  xpReward: number;
}

export interface ParsedSyllabus {
  courseName: string;
  courseCode: string;
  assignments: ParsedAssignment[];
  totalAssignments: number;
}

export async function parseSyllabusWithAI(syllabusText: string): Promise<ParsedSyllabus> {
  // For demonstration purposes, directly use fallback parser since OpenAI quota is exceeded
  console.log("Using fallback parser for syllabus analysis...");
  return parseWithFallback(syllabusText);
}

function parseWithFallback(syllabusText: string): ParsedSyllabus {
  const lines = syllabusText.toLowerCase().split('\n');
  const assignments: ParsedAssignment[] = [];
  
  // Extract course info
  let courseName = "Unknown Course";
  let courseCode = "UNKNOWN";
  
  for (const line of lines) {
    if (line.includes('course title:') || line.includes('course:')) {
      courseName = line.split(':')[1]?.trim() || courseName;
    }
    if (line.includes('course code:') || line.includes('code:')) {
      courseCode = line.split(':')[1]?.trim() || courseCode;
    }
  }
  
  // Look for assignments with dates
  const assignmentKeywords = ['assignment', 'exam', 'quiz', 'project', 'presentation', 'paper', 'midterm', 'final', 'memo', 'discussion'];
  const datePatterns = [
    /(\w+\s+\d{1,2},?\s+\d{4})/gi, // May 20, 2025
    /(\d{1,2}\/\d{1,2}\/\d{4})/gi, // 5/20/2025
    /(\d{4}-\d{2}-\d{2})/gi // 2025-05-20
  ];
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const hasAssignmentKeyword = assignmentKeywords.some(keyword => line.includes(keyword));
    
    if (hasAssignmentKeyword) {
      // Look for dates in this line and next few lines
      let foundDate = null;
      let description = "Course assignment";
      
      for (let j = i; j < Math.min(i + 3, lines.length); j++) {
        const searchLine = lines[j];
        for (const pattern of datePatterns) {
          const match = searchLine.match(pattern);
          if (match) {
            foundDate = match[0];
            break;
          }
        }
        if (foundDate) break;
      }
      
      // Determine priority and XP
      let priority: "low" | "medium" | "high" = "medium";
      let xpReward = 20;
      
      if (line.includes('final') || line.includes('midterm')) {
        priority = "high";
        xpReward = 30;
      } else if (line.includes('quiz') || line.includes('discussion')) {
        priority = "low";
        xpReward = 15;
      }
      
      // Convert date to ISO format
      let dueDate = "2025-06-01"; // Default date
      if (foundDate) {
        try {
          const parsedDate = new Date(foundDate);
          if (!isNaN(parsedDate.getTime())) {
            dueDate = parsedDate.toISOString().split('T')[0];
          }
        } catch (e) {
          // Keep default date
        }
      }
      
      // Extract title
      let title = line.trim();
      if (title.includes('-')) {
        title = title.split('-')[0].trim();
      }
      if (title.includes('due')) {
        title = title.split('due')[0].trim();
      }
      
      // Clean up title
      title = title.replace(/^\d+\.?\s*/, '').trim(); // Remove numbers
      title = title.charAt(0).toUpperCase() + title.slice(1); // Capitalize
      
      if (title.length > 5) { // Only add if we have a meaningful title
        assignments.push({
          title,
          description,
          dueDate,
          priority,
          xpReward
        });
      }
    }
  }
  
  console.log("Fallback parser found:", assignments.length, "assignments");
  
  return {
    courseName,
    courseCode: courseCode.toUpperCase(),
    assignments,
    totalAssignments: assignments.length
  };
}

export async function summarizeText(text: string, maxLength: number = 500): Promise<string> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: `Please summarize the following text in ${maxLength} characters or less, focusing on the key academic information:\n\n${text}`
        }
      ],
      max_tokens: Math.floor(maxLength / 3) // Rough estimate for tokens
    });

    return response.choices[0].message.content || text.substring(0, maxLength);
  } catch (error) {
    console.error("Error summarizing text:", error);
    return text.substring(0, maxLength);
  }
}