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
  try {
    const prompt = `You are an expert academic assistant that extracts assignment information from college course syllabi. 

Analyze the following syllabus text and extract:
1. Course name and course code
2. All assignments, projects, exams, quizzes, and homework with their due dates
3. Assignment descriptions and any priority indicators

For each assignment, determine:
- Title: Clear, descriptive name
- Description: Brief summary of what's required
- Due date: Convert to ISO date format (YYYY-MM-DD) - if year is missing, assume current academic year
- Priority: "high" for exams/major projects, "medium" for assignments/papers, "low" for quizzes/homework
- XP reward: 30 for high priority, 20 for medium, 15 for low

Return your response as JSON in this exact format:
{
  "courseName": "Course Name",
  "courseCode": "COURSE 101",
  "assignments": [
    {
      "title": "Assignment Title",
      "description": "Brief description",
      "dueDate": "2024-MM-DD",
      "priority": "medium",
      "xpReward": 20
    }
  ],
  "totalAssignments": 5
}

Syllabus text:
${syllabusText}`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert academic assistant. Respond only with valid JSON in the specified format."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.3
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");
    
    // Validate the response structure
    if (!result.courseName || !result.assignments || !Array.isArray(result.assignments)) {
      throw new Error("Invalid response format from AI");
    }

    return result as ParsedSyllabus;
  } catch (error) {
    console.error("Error parsing syllabus with AI:", error);
    throw new Error("Failed to parse syllabus content");
  }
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